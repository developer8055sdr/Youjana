import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const categoryValidator = v.union(
  v.literal("my_villagers"),
  v.literal("other_villagers")
);

export const wifeValidator = v.object({
  fullName: v.string(),
  aadhaar: v.string(),
  voterId: v.string(),
  referenceNo: v.string(),
  voterIdType: v.union(v.literal("epic"), v.literal("reference")),
  mobile: v.string(),
  partNo: v.string(),
  serialNo: v.string(),
});

export const husbandValidator = v.object({
  fullName: v.string(),
  aadhaarLast4: v.string(),
  voterId: v.string(),
});

export const locationValidator = v.object({
  district: v.string(),
  tehsil: v.string(),
  block: v.string(),
  gramPanchayat: v.string(),
  village: v.string(),
});

export default defineSchema({
  villagers: defineTable({
    userId: v.string(),
    category: categoryValidator,
    isCompleted: v.boolean(),
    isDisabled: v.boolean(),
    isPaid: v.optional(v.boolean()),
    registrationRefNo: v.optional(v.string()),
    hasReferenceNo: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
    titleSortKey: v.string(),
    // Full Aadhaar is NEVER stored in searchText
    searchText: v.string(),
    // Keyed HMAC-SHA256 hash (server-only secret) for exact 12-digit lookup
    wifeAadhaarHash: v.optional(v.string()),
    // Indexed key for O(1) duplicate detection during JSON import
    dedupeKey: v.string(),
    wife: wifeValidator,
    husband: husbandValidator,
    location: v.optional(locationValidator),
  })
    // Pagination + Newest/Oldest sorting
    .index("by_user_cat_vis_created", [
      "userId",
      "category",
      "isDisabled",
      "createdAt",
    ])
    // Pagination + Name A-Z / Z-A sorting
    .index("by_user_cat_vis_title", [
      "userId",
      "category",
      "isDisabled",
      "titleSortKey",
    ])
    // Exact 12-digit Aadhaar lookup (keyed HMAC hash)
    .index("by_user_cat_vis_aadhaarHash", [
      "userId",
      "category",
      "isDisabled",
      "wifeAadhaarHash",
    ])
    // Fast duplicate check for importBatch (no full-table .collect())
    .index("by_user_dedupeKey", ["userId", "dedupeKey"])
    // Fast paginated export & resumable batch clear
    .index("by_user_category", ["userId", "category"])
    .index("by_user", ["userId"])
    // Full-text search (excludes full Aadhaar)
    .searchIndex("search_villagers", {
      searchField: "searchText",
      filterFields: [
        "userId",
        "category",
        "isDisabled",
        "isCompleted",
        "hasReferenceNo",
      ],
    }),

  // O(1) Dashboard & Settings counters (avoids .collect() on dashboard load)
  userStats: defineTable({
    userId: v.string(),
    myActive: v.number(),
    otherActive: v.number(),
    completedActive: v.number(),
    pendingActive: v.number(),
    disabledTotal: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  userPreferences: defineTable({
    userId: v.string(),
    theme: v.union(v.literal("light"), v.literal("dark")),
    sidebarCollapsed: v.boolean(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  accessAllowlist: defineTable({
    email: v.string(),
    normalizedEmail: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    status: v.union(v.literal("approved"), v.literal("revoked")),
    addedAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["normalizedEmail"]),
});