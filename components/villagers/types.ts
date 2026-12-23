import type { Id } from "@/convex/_generated/dataModel";

export type VillagerCategory = "my_villagers" | "other_villagers";

export type VillagerStatusFilter =
  | "all"
  | "pending"
  | "completed"
  | "paid"
  | "unpaid"
  | "ref-only";

export type VillagerVisibility = "active" | "disabled";

export type VillagerSort = "newest" | "oldest" | "name-asc" | "name-desc";

export interface SafeVillagerRecord {
  _id: Id<"villagers">;
  _creationTime: number;
  category: VillagerCategory;
  isCompleted: boolean;
  isDisabled: boolean;
  isPaid?: boolean;
  registrationRefNo?: string;
  hasReferenceNo: boolean;
  createdAt: number;
  updatedAt: number;
  wife: {
    fullName: string;
    aadhaarMasked: string;
    hasFullAadhaar: boolean;
    voterId: string;
    referenceNo: string;
    voterIdType: "epic" | "reference";
    mobile: string;
    partNo: string;
    serialNo: string;
  };
  husband: {
    fullName: string;
    aadhaarLast4: string;
    voterId: string;
  };
  location?: {
    district: string;
    tehsil: string;
    block: string;
    gramPanchayat: string;
    village: string;
  };
}