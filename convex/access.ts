import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { authComponent } from "./auth";

export type AccessRole = "admin" | "user";
export type AccessStatus = "approved" | "revoked";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function getSafeAuthUser(ctx: QueryCtx | MutationCtx) {
  try {
    return await authComponent.getAuthUser(ctx);
  } catch {
    return null;
  }
}

export interface ApprovedSession {
  userId: string;
  email: string;
  normalizedEmail: string;
  role: AccessRole;
}

/**
 * Resolves the current session against the Convex `accessAllowlist` table.
 * Never trusts client-supplied emails. Enforces `status === "approved"`.
 */
export async function resolveAccessState(ctx: QueryCtx | MutationCtx) {
  const user = await getSafeAuthUser(ctx);
  if (!user) {
    return {
      authenticated: false as const,
      authorized: false as const,
      status: "unauthenticated" as const,
      email: null,
      role: null,
      userId: null,
    };
  }

  const rawEmail = typeof user.email === "string" ? user.email.trim() : "";
  if (!rawEmail) {
    return {
      authenticated: true as const,
      authorized: false as const,
      status: "unlisted" as const,
      email: null,
      role: null,
      userId: user._id,
    };
  }

  // If the provider explicitly marks emailVerified as false, deny access.
  if (
    "emailVerified" in user &&
    typeof user.emailVerified === "boolean" &&
    user.emailVerified === false
  ) {
    return {
      authenticated: true as const,
      authorized: false as const,
      status: "unverified" as const,
      email: rawEmail,
      role: null,
      userId: user._id,
    };
  }

  const normalizedEmail = normalizeEmail(rawEmail);

  // Indexed lookup on normalizedEmail
  const entry = await ctx.db
    .query("accessAllowlist")
    .withIndex("by_email", (q) => q.eq("normalizedEmail", normalizedEmail))
    .unique();

  if (!entry) {
    return {
      authenticated: true as const,
      authorized: false as const,
      status: "unlisted" as const,
      email: rawEmail,
      role: null,
      userId: user._id,
    };
  }

  if (entry.status !== "approved") {
    return {
      authenticated: true as const,
      authorized: false as const,
      status: "revoked" as const,
      email: rawEmail,
      role: null,
      userId: user._id,
    };
  }

  return {
    authenticated: true as const,
    authorized: true as const,
    status: "approved" as const,
    email: rawEmail,
    normalizedEmail,
    role: entry.role as AccessRole,
    userId: user._id,
  };
}

/**
 * Use in ALL protected queries, mutations, and actions.
 * Throws ConvexError if unauthenticated, unverified, unlisted, or revoked.
 */
export async function requireApprovedAccess(
  ctx: QueryCtx | MutationCtx
): Promise<ApprovedSession> {
  const state = await resolveAccessState(ctx);
  if (!state.authenticated) {
    throw new ConvexError("UNAUTHENTICATED");
  }
  if (!state.authorized || !state.normalizedEmail || !state.role || !state.userId) {
    throw new ConvexError("ACCESS_DENIED");
  }
  return {
    userId: state.userId,
    email: state.email,
    normalizedEmail: state.normalizedEmail,
    role: state.role,
  };
}

/**
 * Use in ALL administrator-only queries and mutations.
 */
export async function requireAdminAccess(
  ctx: QueryCtx | MutationCtx
): Promise<ApprovedSession> {
  const session = await requireApprovedAccess(ctx);
  if (session.role !== "admin") {
    throw new ConvexError("ADMIN_REQUIRED");
  }
  return session;
}

/**
 * Reactive client query for AccessGate.
 * Never exposes allowlist records or other users' emails.
 */
export const getMyAccess = query({
  args: {},
  handler: async (ctx) => {
    const state = await resolveAccessState(ctx);
    return {
      authenticated: state.authenticated,
      authorized: state.authorized,
      status: state.status,
      email: state.email,
      role: state.role,
    };
  },
});

/**
 * Admin-only: List all allowlist entries.
 */
export const listAllowlist = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminAccess(ctx);
    return await ctx.db.query("accessAllowlist").collect();
  },
});

/**
 * Admin-only: Add or update an allowlist entry.
 * Prevents duplicate normalized emails via indexed lookup.
 */
export const upsertAllowlistEntry = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    status: v.union(v.literal("approved"), v.literal("revoked")),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminAccess(ctx);
    const trimmed = args.email.trim();
    const normalizedEmail = normalizeEmail(trimmed);

    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      throw new ConvexError("INVALID_EMAIL");
    }

    // Prevent an admin from accidentally locking themselves out via UI mutation
    if (
      normalizedEmail === admin.normalizedEmail &&
      (args.role !== "admin" || args.status !== "approved")
    ) {
      throw new ConvexError("CANNOT_MODIFY_OWN_ADMIN_ACCESS");
    }

    const now = Date.now();
    const existing = await ctx.db
      .query("accessAllowlist")
      .withIndex("by_email", (q) => q.eq("normalizedEmail", normalizedEmail))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        email: trimmed,
        role: args.role,
        status: args.status,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("accessAllowlist", {
      email: trimmed,
      normalizedEmail,
      role: args.role,
      status: args.status,
      addedAt: now,
      updatedAt: now,
    });
  },
});

/**
 * Admin-only: Revoke or restore an existing allowlist entry by ID.
 */
export const setAllowlistStatus = mutation({
  args: {
    id: v.id("accessAllowlist"),
    status: v.union(v.literal("approved"), v.literal("revoked")),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminAccess(ctx);
    const target = await ctx.db.get(args.id);
    if (!target) {
      throw new ConvexError("NOT_FOUND");
    }
    if (target.normalizedEmail === admin.normalizedEmail && args.status === "revoked") {
      throw new ConvexError("CANNOT_REVOKE_SELF");
    }
    await ctx.db.patch(args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });
  },
});