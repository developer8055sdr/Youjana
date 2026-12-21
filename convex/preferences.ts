import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { authComponent } from "./auth";

export const get = query({
  args: {},
  handler: async (ctx) => {
    let user;
    try {
      user = await authComponent.getAuthUser(ctx);
    } catch {
      return null;
    }
    if (!user) return null;

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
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
    let user;
    try {
      user = await authComponent.getAuthUser(ctx);
    } catch {
      throw new ConvexError("Unauthorized");
    }
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const existing = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    const now = Date.now();

    if (!existing) {
      await ctx.db.insert("userPreferences", {
        userId: user._id,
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