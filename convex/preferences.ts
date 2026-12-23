import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireApprovedAccess, resolveAccessState } from "./access";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const access = await resolveAccessState(ctx);
    if (!access.authorized || !access.userId) return null;

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", access.userId))
      .unique();

    return {
      theme: existing?.theme ?? ("light" as const),
      sidebarCollapsed: existing?.sidebarCollapsed ?? false,
    };
  },
});

export const update = mutation({
  args: {
    theme: v.optional(v.union(v.literal("light"), v.literal("dark"))),
    sidebarCollapsed: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const now = Date.now();

    if (!existing) {
      await ctx.db.insert("userPreferences", {
        userId,
        theme: args.theme ?? "light",
        sidebarCollapsed: args.sidebarCollapsed ?? false,
        updatedAt: now,
      });
      return;
    }

    await ctx.db.patch(existing._id, {
      theme: args.theme ?? existing.theme,
      sidebarCollapsed: args.sidebarCollapsed ?? existing.sidebarCollapsed,
      updatedAt: now,
    });
  },
});