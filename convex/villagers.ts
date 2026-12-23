import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { requireApprovedAccess, resolveAccessState } from "./access";
import {
  categoryValidator,
  husbandValidator,
  locationValidator,
  wifeValidator,
} from "./schema";

const MAX_IMPORT_BATCH_SIZE = 100;
const CLEAR_BATCH_SIZE = 100;

type Category = "my_villagers" | "other_villagers";
type StatusFilter =
  | "all"
  | "pending"
  | "completed"
  | "paid"
  | "unpaid"
  | "ref-only";

interface WifeInput {
  fullName: string;
  aadhaar: string;
  voterId: string;
  referenceNo: string;
  voterIdType: "epic" | "reference";
  mobile: string;
  partNo: string;
  serialNo: string;
}

interface HusbandInput {
  fullName: string;
  aadhaarLast4: string;
  voterId: string;
}

interface LocationInput {
  district: string;
  tehsil: string;
  block: string;
  gramPanchayat: string;
  village: string;
}

function cleanStr(value: string | undefined, maxLen = 120): string {
  if (!value) return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function cleanUpperStr(value: string | undefined, maxLen = 40): string {
  return cleanStr(value, maxLen).toUpperCase();
}

function cleanDigits(value: string | undefined, maxLen: number): string {
  if (!value) return "";
  return value.replace(/\D/g, "").slice(0, maxLen);
}

function maskAadhaar(digits: string): string {
  if (!digits) return "";
  if (digits.length <= 4) return `XXXX XXXX ${digits}`;
  return `XXXX XXXX ${digits.slice(-4)}`;
}

async function computeAadhaarHash(
  aadhaarDigits: string
): Promise<string | undefined> {
  if (!/^\d{12}$/.test(aadhaarDigits)) return undefined;
  const secret = process.env.AADHAAR_HASH_SECRET;
  if (!secret) {
    throw new Error(
      "Server configuration error: Aadhaar hashing is not configured."
    );
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(aadhaarDigits)
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeRecordFields(input: {
  category: Category;
  registrationRefNo?: string;
  wife: WifeInput;
  husband: HusbandInput;
  location?: LocationInput;
}) {
  const rawVoterId = cleanUpperStr(input.wife.voterId, 32);
  const rawReferenceNo = cleanUpperStr(input.wife.referenceNo, 32);
  const registrationRefNo = cleanUpperStr(input.registrationRefNo, 64);
  const voterIdType: "epic" | "reference" =
    input.wife.voterIdType === "reference" ||
    (!rawVoterId && Boolean(rawReferenceNo))
      ? "reference"
      : "epic";

  const wifeAadhaar = cleanDigits(input.wife.aadhaar, 12);
  if (wifeAadhaar.length > 0 && wifeAadhaar.length !== 12) {
    throw new Error("Wife Aadhaar must be exactly 12 digits if provided.");
  }

  const wifeMobile = cleanDigits(input.wife.mobile, 10);
  if (wifeMobile.length > 0 && wifeMobile.length !== 10) {
    throw new Error(
      "Wife Mobile number must be exactly 10 digits if provided."
    );
  }

  const husbandLast4 = cleanDigits(input.husband.aadhaarLast4, 4);
  if (husbandLast4.length > 0 && husbandLast4.length !== 4) {
    throw new Error("Husband Aadhaar must be the last 4 digits if provided.");
  }

  const wife: WifeInput = {
    fullName: cleanStr(input.wife.fullName, 120),
    aadhaar: wifeAadhaar,
    voterId: rawVoterId,
    referenceNo: rawReferenceNo,
    voterIdType,
    mobile: wifeMobile,
    partNo: cleanStr(input.wife.partNo, 30),
    serialNo: cleanStr(input.wife.serialNo, 30),
  };

  const husband: HusbandInput = {
    fullName: cleanStr(input.husband.fullName, 120),
    aadhaarLast4: husbandLast4,
    voterId: cleanUpperStr(input.husband.voterId, 32),
  };

  const location: LocationInput | undefined =
    input.category === "other_villagers"
      ? {
          district: cleanStr(input.location?.district, 100),
          tehsil: cleanStr(input.location?.tehsil, 100),
          block: cleanStr(input.location?.block, 100),
          gramPanchayat: cleanStr(input.location?.gramPanchayat, 100),
          village: cleanStr(input.location?.village, 100),
        }
      : undefined;

  const hasReferenceNo = Boolean(wife.referenceNo || registrationRefNo);

  const primaryTitle =
    wife.fullName ||
    husband.fullName ||
    wife.voterId ||
    wife.referenceNo ||
    husband.voterId ||
    "Untitled";
  const titleSortKey = primaryTitle.toLowerCase();

  // Full 12-digit Aadhaar is strictly excluded from searchText
  const searchTokens = [
    wife.fullName,
    wife.voterId,
    wife.referenceNo,
    registrationRefNo,
    wife.mobile,
    wife.partNo,
    wife.serialNo,
    husband.fullName,
    husband.voterId,
    husband.aadhaarLast4,
    location?.district ?? "",
    location?.tehsil ?? "",
    location?.block ?? "",
    location?.gramPanchayat ?? "",
    location?.village ?? "",
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const searchText = searchTokens.join(" ");

  const dedupeParts = [
    input.category,
    wife.fullName.toLowerCase(),
    wife.voterId,
    wife.referenceNo,
    wife.mobile,
    wife.partNo.toLowerCase(),
    wife.serialNo.toLowerCase(),
    husband.fullName.toLowerCase(),
    husband.voterId,
    location?.village.toLowerCase() ?? "",
  ];
  const dedupeKey = dedupeParts.join("|");

  return {
    registrationRefNo,
    wife,
    husband,
    location,
    hasReferenceNo,
    titleSortKey,
    searchText,
    dedupeKey,
  };
}

function docHasAnyReferenceNo(doc: Doc<"villagers">): boolean {
  const hasWifeRef = Boolean(doc.wife.referenceNo?.trim());
  const hasRegRef = Boolean(doc.registrationRefNo?.trim());
  return hasWifeRef || hasRegRef;
}

function toSafeRecord(doc: Doc<"villagers">) {
  return {
    _id: doc._id,
    _creationTime: doc._creationTime,
    category: doc.category,
    isCompleted: doc.isCompleted,
    isDisabled: doc.isDisabled,
    isPaid: Boolean(doc.isPaid),
    registrationRefNo: doc.registrationRefNo ?? "",
    hasReferenceNo: docHasAnyReferenceNo(doc),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    wife: {
      fullName: doc.wife.fullName,
      aadhaarMasked: maskAadhaar(doc.wife.aadhaar),
      hasFullAadhaar: doc.wife.aadhaar.length === 12,
      voterId: doc.wife.voterId,
      referenceNo: doc.wife.referenceNo,
      voterIdType: doc.wife.voterIdType,
      mobile: doc.wife.mobile,
      partNo: doc.wife.partNo,
      serialNo: doc.wife.serialNo,
    },
    husband: {
      fullName: doc.husband.fullName,
      aadhaarLast4: doc.husband.aadhaarLast4,
      voterId: doc.husband.voterId,
    },
    location: doc.location,
  };
}

function matchesStatus(doc: Doc<"villagers">, status: StatusFilter): boolean {
  if (status === "completed") return doc.isCompleted;
  if (status === "pending") return !doc.isCompleted;
  if (status === "paid") return Boolean(doc.isPaid);
  if (status === "unpaid") return !doc.isPaid;
  if (status === "ref-only") return docHasAnyReferenceNo(doc);
  return true;
}

interface StatDelta {
  myActive: number;
  otherActive: number;
  completedActive: number;
  pendingActive: number;
  disabledTotal: number;
}

function getRecordStatContribution(
  category: Category,
  isDisabled: boolean,
  isCompleted: boolean,
  sign: 1 | -1
): StatDelta {
  if (isDisabled) {
    return {
      myActive: 0,
      otherActive: 0,
      completedActive: 0,
      pendingActive: 0,
      disabledTotal: sign,
    };
  }
  return {
    myActive: category === "my_villagers" ? sign : 0,
    otherActive: category === "other_villagers" ? sign : 0,
    completedActive: isCompleted ? sign : 0,
    pendingActive: !isCompleted ? sign : 0,
    disabledTotal: 0,
  };
}

async function applyStatsDelta(
  ctx: MutationCtx,
  userId: string,
  delta: StatDelta
) {
  if (
    delta.myActive === 0 &&
    delta.otherActive === 0 &&
    delta.completedActive === 0 &&
    delta.pendingActive === 0 &&
    delta.disabledTotal === 0
  ) {
    return;
  }

  const existing = await ctx.db
    .query("userStats")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();

  const now = Date.now();

  if (!existing) {
    await ctx.db.insert("userStats", {
      userId,
      myActive: Math.max(0, delta.myActive),
      otherActive: Math.max(0, delta.otherActive),
      completedActive: Math.max(0, delta.completedActive),
      pendingActive: Math.max(0, delta.pendingActive),
      disabledTotal: Math.max(0, delta.disabledTotal),
      updatedAt: now,
    });
    return;
  }

  await ctx.db.patch(existing._id, {
    myActive: Math.max(0, existing.myActive + delta.myActive),
    otherActive: Math.max(0, existing.otherActive + delta.otherActive),
    completedActive: Math.max(
      0,
      existing.completedActive + delta.completedActive
    ),
    pendingActive: Math.max(0, existing.pendingActive + delta.pendingActive),
    disabledTotal: Math.max(0, existing.disabledTotal + delta.disabledTotal),
    updatedAt: now,
  });
}

export const getDashboardStats = query({
  args: {},
  handler: async (ctx) => {
    const access = await resolveAccessState(ctx);
    if (!access.authorized || !access.userId) return null;
    const userId = access.userId;

    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const myVillagers = stats?.myActive ?? 0;
    const otherVillagers = stats?.otherActive ?? 0;
    const completed = stats?.completedActive ?? 0;
    const pending = stats?.pendingActive ?? 0;
    const disabled = stats?.disabledTotal ?? 0;
    const totalRecords = myVillagers + otherVillagers;

    return {
      totalRecords,
      myVillagers,
      otherVillagers,
      completed,
      pending,
      disabled,
      allStoredCount: totalRecords + disabled,
    };
  },
});

export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    category: categoryValidator,
    search: v.optional(v.string()),
    status: v.union(
      v.literal("all"),
      v.literal("pending"),
      v.literal("completed"),
      v.literal("paid"),
      v.literal("unpaid"),
      v.literal("ref-only")
    ),
    visibility: v.union(v.literal("active"), v.literal("disabled")),
    sort: v.union(
      v.literal("newest"),
      v.literal("oldest"),
      v.literal("name-asc"),
      v.literal("name-desc")
    ),
  },
  handler: async (ctx, args) => {
    const access = await resolveAccessState(ctx);
    if (!access.authorized || !access.userId) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    const userId = access.userId;

    const isDisabled = args.visibility === "disabled";
    const trimmedSearch = (args.search ?? "").trim();

    // 1. Exact 12-digit Aadhaar lookup via keyed HMAC-SHA256 hash
    if (/^\d{12}$/.test(trimmedSearch)) {
      const hash = await computeAadhaarHash(trimmedSearch);
      if (!hash) {
        return { page: [], isDone: true, continueCursor: "" };
      }

      const res = await ctx.db
        .query("villagers")
        .withIndex("by_user_cat_vis_aadhaarHash", (q) =>
          q
            .eq("userId", userId)
            .eq("category", args.category)
            .eq("isDisabled", isDisabled)
            .eq("wifeAadhaarHash", hash)
        )
        .paginate(args.paginationOpts);

      return {
        ...res,
        page: res.page
          .filter((doc) => matchesStatus(doc, args.status))
          .map(toSafeRecord),
      };
    }

    // 2. Full-text search index (excludes full Aadhaar)
    if (trimmedSearch.length > 0) {
      const res = await ctx.db
        .query("villagers")
        .withSearchIndex("search_villagers", (q) => {
          let builder = q
            .search("searchText", trimmedSearch)
            .eq("userId", userId)
            .eq("category", args.category)
            .eq("isDisabled", isDisabled);

          if (args.status === "completed") {
            builder = builder.eq("isCompleted", true);
          } else if (args.status === "pending") {
            builder = builder.eq("isCompleted", false);
          }

          return builder;
        })
        .paginate(args.paginationOpts);

      return {
        ...res,
        page: res.page
          .filter((doc) => matchesStatus(doc, args.status))
          .map(toSafeRecord),
      };
    }

    // 3. Indexed browsing + sorting + cursor pagination
    const orderedQuery =
      args.sort === "name-asc"
        ? ctx.db
            .query("villagers")
            .withIndex("by_user_cat_vis_title", (q) =>
              q
                .eq("userId", userId)
                .eq("category", args.category)
                .eq("isDisabled", isDisabled)
            )
            .order("asc")
        : args.sort === "name-desc"
          ? ctx.db
              .query("villagers")
              .withIndex("by_user_cat_vis_title", (q) =>
                q
                  .eq("userId", userId)
                  .eq("category", args.category)
                  .eq("isDisabled", isDisabled)
              )
              .order("desc")
          : args.sort === "oldest"
            ? ctx.db
                .query("villagers")
                .withIndex("by_user_cat_vis_created", (q) =>
                  q
                    .eq("userId", userId)
                    .eq("category", args.category)
                    .eq("isDisabled", isDisabled)
                )
                .order("asc")
            : ctx.db
                .query("villagers")
                .withIndex("by_user_cat_vis_created", (q) =>
                  q
                    .eq("userId", userId)
                    .eq("category", args.category)
                    .eq("isDisabled", isDisabled)
                )
                .order("desc");

    const filteredQuery =
      args.status === "completed"
        ? orderedQuery.filter((q) => q.eq(q.field("isCompleted"), true))
        : args.status === "pending"
          ? orderedQuery.filter((q) => q.eq(q.field("isCompleted"), false))
          : args.status === "paid"
            ? orderedQuery.filter((q) => q.eq(q.field("isPaid"), true))
            : args.status === "unpaid"
              ? orderedQuery.filter((q) => q.neq(q.field("isPaid"), true))
              : args.status === "ref-only"
                ? orderedQuery.filter((q) =>
                    q.or(
                      q.eq(q.field("hasReferenceNo"), true),
                      q.and(
                        q.neq(q.field("registrationRefNo"), undefined),
                        q.neq(q.field("registrationRefNo"), "")
                      )
                    )
                  )
                : orderedQuery;

    const res = await filteredQuery.paginate(args.paginationOpts);

    return {
      ...res,
      page: res.page
        .filter((doc) => matchesStatus(doc, args.status))
        .map(toSafeRecord),
    };
  },
});

export const getSensitiveAadhaar = query({
  args: { id: v.id("villagers") },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const doc = await ctx.db.get(args.id);
    if (!doc || doc.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    return { aadhaar: doc.wife.aadhaar };
  },
});

export const create = mutation({
  args: {
    category: categoryValidator,
    isPaid: v.optional(v.boolean()),
    registrationRefNo: v.optional(v.string()),
    wife: wifeValidator,
    husband: husbandValidator,
    location: v.optional(locationValidator),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const normalized = normalizeRecordFields({
      category: args.category,
      registrationRefNo: args.registrationRefNo,
      wife: args.wife,
      husband: args.husband,
      location: args.location,
    });

    const wifeAadhaarHash = await computeAadhaarHash(normalized.wife.aadhaar);
    const now = Date.now();
    const isPaid = Boolean(args.isPaid);

    const id = await ctx.db.insert("villagers", {
      userId,
      category: args.category,
      isCompleted: false,
      isDisabled: false,
      isPaid,
      registrationRefNo: normalized.registrationRefNo || undefined,
      hasReferenceNo: normalized.hasReferenceNo,
      createdAt: now,
      updatedAt: now,
      titleSortKey: normalized.titleSortKey,
      searchText: normalized.searchText,
      wifeAadhaarHash,
      dedupeKey: normalized.dedupeKey,
      wife: normalized.wife,
      husband: normalized.husband,
      location: normalized.location,
    });

    await applyStatsDelta(
      ctx,
      userId,
      getRecordStatContribution(args.category, false, false, 1)
    );

    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("villagers"),
    isPaid: v.optional(v.boolean()),
    registrationRefNo: v.optional(v.string()),
    wife: wifeValidator,
    husband: husbandValidator,
    location: v.optional(locationValidator),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    const normalized = normalizeRecordFields({
      category: existing.category,
      registrationRefNo:
        args.registrationRefNo !== undefined
          ? args.registrationRefNo
          : existing.registrationRefNo,
      wife: args.wife,
      husband: args.husband,
      location: args.location,
    });

    const wifeAadhaarHash = await computeAadhaarHash(normalized.wife.aadhaar);

    await ctx.db.patch(args.id, {
      isPaid:
        args.isPaid !== undefined ? args.isPaid : Boolean(existing.isPaid),
      registrationRefNo: normalized.registrationRefNo || undefined,
      hasReferenceNo: normalized.hasReferenceNo,
      updatedAt: Date.now(),
      titleSortKey: normalized.titleSortKey,
      searchText: normalized.searchText,
      wifeAadhaarHash,
      dedupeKey: normalized.dedupeKey,
      wife: normalized.wife,
      husband: normalized.husband,
      location: normalized.location,
    });

    return args.id;
  },
});

export const toggleCompleted = mutation({
  args: { id: v.id("villagers") },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    const nextCompleted = !existing.isCompleted;
    await ctx.db.patch(args.id, {
      isCompleted: nextCompleted,
      updatedAt: Date.now(),
    });

    if (!existing.isDisabled) {
      await applyStatsDelta(ctx, userId, {
        myActive: 0,
        otherActive: 0,
        completedActive: nextCompleted ? 1 : -1,
        pendingActive: nextCompleted ? -1 : 1,
        disabledTotal: 0,
      });
    }

    return nextCompleted;
  },
});

export const togglePaid = mutation({
  args: { id: v.id("villagers") },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    const nextPaid = !Boolean(existing.isPaid);
    await ctx.db.patch(args.id, {
      isPaid: nextPaid,
      updatedAt: Date.now(),
    });

    return nextPaid;
  },
});

export const toggleDisabled = mutation({
  args: { id: v.id("villagers") },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    const nextDisabled = !existing.isDisabled;
    await ctx.db.patch(args.id, {
      isDisabled: nextDisabled,
      updatedAt: Date.now(),
    });

    const removeOld = getRecordStatContribution(
      existing.category,
      existing.isDisabled,
      existing.isCompleted,
      -1
    );
    const addNew = getRecordStatContribution(
      existing.category,
      nextDisabled,
      existing.isCompleted,
      1
    );

    await applyStatsDelta(ctx, userId, {
      myActive: removeOld.myActive + addNew.myActive,
      otherActive: removeOld.otherActive + addNew.otherActive,
      completedActive: removeOld.completedActive + addNew.completedActive,
      pendingActive: removeOld.pendingActive + addNew.pendingActive,
      disabledTotal: removeOld.disabledTotal + addNew.disabledTotal,
    });

    return nextDisabled;
  },
});

export const remove = mutation({
  args: { id: v.id("villagers") },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Record not found");
    }

    await ctx.db.delete(args.id);

    await applyStatsDelta(
      ctx,
      userId,
      getRecordStatContribution(
        existing.category,
        existing.isDisabled,
        existing.isCompleted,
        -1
      )
    );

    return args.id;
  },
});

export const exportRecordsPage = query({
  args: {
    target: v.union(
      v.literal("my_villagers"),
      v.literal("other_villagers"),
      v.literal("all")
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const access = await resolveAccessState(ctx);
    if (!access.authorized || !access.userId) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    const userId = access.userId;

    if (args.target === "all") {
      return await ctx.db
        .query("villagers")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .paginate(args.paginationOpts);
    }

    const targetCategory = args.target;
    return await ctx.db
      .query("villagers")
      .withIndex("by_user_category", (q) =>
        q.eq("userId", userId).eq("category", targetCategory)
      )
      .paginate(args.paginationOpts);
  },
});

export const importBatch = mutation({
  args: {
    strategy: v.union(
      v.literal("add-all"),
      v.literal("skip-duplicates"),
      v.literal("update-matching")
    ),
    records: v.array(
      v.object({
        category: categoryValidator,
        isCompleted: v.optional(v.boolean()),
        isDisabled: v.optional(v.boolean()),
        isPaid: v.optional(v.boolean()),
        registrationRefNo: v.optional(v.string()),
        createdAt: v.optional(v.number()),
        updatedAt: v.optional(v.number()),
        wife: wifeValidator,
        husband: husbandValidator,
        location: v.optional(locationValidator),
      })
    ),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    if (args.records.length > MAX_IMPORT_BATCH_SIZE) {
      throw new ConvexError(
        `Maximum ${MAX_IMPORT_BATCH_SIZE} records allowed per import.`
      );
    }

    let added = 0;
    let updated = 0;
    let skipped = 0;

    const delta: StatDelta = {
      myActive: 0,
      otherActive: 0,
      completedActive: 0,
      pendingActive: 0,
      disabledTotal: 0,
    };

    const now = Date.now();

    for (const item of args.records) {
      const normalized = normalizeRecordFields({
        category: item.category,
        registrationRefNo: item.registrationRefNo,
        wife: item.wife,
        husband: item.husband,
        location: item.location,
      });

      const wifeAadhaarHash = await computeAadhaarHash(normalized.wife.aadhaar);
      const isCompleted = Boolean(item.isCompleted);
      const isDisabled = Boolean(item.isDisabled);
      const isPaid = Boolean(item.isPaid);
      const createdAt = item.createdAt ?? now;
      const updatedAt = item.updatedAt ?? now;

      if (args.strategy !== "add-all") {
        const duplicate = await ctx.db
          .query("villagers")
          .withIndex("by_user_dedupeKey", (q) =>
            q.eq("userId", userId).eq("dedupeKey", normalized.dedupeKey)
          )
          .first();

        if (duplicate) {
          if (args.strategy === "skip-duplicates") {
            skipped++;
            continue;
          }

          if (args.strategy === "update-matching") {
            const oldContrib = getRecordStatContribution(
              duplicate.category,
              duplicate.isDisabled,
              duplicate.isCompleted,
              -1
            );
            const newContrib = getRecordStatContribution(
              item.category,
              isDisabled,
              isCompleted,
              1
            );

            delta.myActive += oldContrib.myActive + newContrib.myActive;
            delta.otherActive += oldContrib.otherActive + newContrib.otherActive;
            delta.completedActive +=
              oldContrib.completedActive + newContrib.completedActive;
            delta.pendingActive +=
              oldContrib.pendingActive + newContrib.pendingActive;
            delta.disabledTotal +=
              oldContrib.disabledTotal + newContrib.disabledTotal;

            await ctx.db.patch(duplicate._id, {
              category: item.category,
              isCompleted,
              isDisabled,
              isPaid,
              registrationRefNo: normalized.registrationRefNo || undefined,
              hasReferenceNo: normalized.hasReferenceNo,
              updatedAt: now,
              titleSortKey: normalized.titleSortKey,
              searchText: normalized.searchText,
              wifeAadhaarHash,
              dedupeKey: normalized.dedupeKey,
              wife: normalized.wife,
              husband: normalized.husband,
              location: normalized.location,
            });
            updated++;
            continue;
          }
        }
      }

      await ctx.db.insert("villagers", {
        userId,
        category: item.category,
        isCompleted,
        isDisabled,
        isPaid,
        registrationRefNo: normalized.registrationRefNo || undefined,
        hasReferenceNo: normalized.hasReferenceNo,
        createdAt,
        updatedAt,
        titleSortKey: normalized.titleSortKey,
        searchText: normalized.searchText,
        wifeAadhaarHash,
        dedupeKey: normalized.dedupeKey,
        wife: normalized.wife,
        husband: normalized.husband,
        location: normalized.location,
      });

      const contrib = getRecordStatContribution(
        item.category,
        isDisabled,
        isCompleted,
        1
      );
      delta.myActive += contrib.myActive;
      delta.otherActive += contrib.otherActive;
      delta.completedActive += contrib.completedActive;
      delta.pendingActive += contrib.pendingActive;
      delta.disabledTotal += contrib.disabledTotal;
      added++;
    }

    await applyStatsDelta(ctx, userId, delta);

    return { added, updated, skipped };
  },
});

export const clearByTargetBatch = mutation({
  args: {
    target: v.union(
      v.literal("my_villagers"),
      v.literal("other_villagers"),
      v.literal("all")
    ),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireApprovedAccess(ctx);

    const batch =
      args.target === "all"
        ? await ctx.db
            .query("villagers")
            .withIndex("by_user", (q) => q.eq("userId", userId))
            .take(CLEAR_BATCH_SIZE)
        : await ctx.db
            .query("villagers")
            .withIndex("by_user_category", (q) =>
              q
                .eq("userId", userId)
                .eq(
                  "category",
                  args.target as "my_villagers" | "other_villagers"
                )
            )
            .take(CLEAR_BATCH_SIZE);

    const delta: StatDelta = {
      myActive: 0,
      otherActive: 0,
      completedActive: 0,
      pendingActive: 0,
      disabledTotal: 0,
    };

    for (const doc of batch) {
      await ctx.db.delete(doc._id);
      const contrib = getRecordStatContribution(
        doc.category,
        doc.isDisabled,
        doc.isCompleted,
        -1
      );
      delta.myActive += contrib.myActive;
      delta.otherActive += contrib.otherActive;
      delta.completedActive += contrib.completedActive;
      delta.pendingActive += contrib.pendingActive;
      delta.disabledTotal += contrib.disabledTotal;
    }

    await applyStatsDelta(ctx, userId, delta);

    return {
      deletedCount: batch.length,
      hasMore: batch.length === CLEAR_BATCH_SIZE,
    };
  },
});