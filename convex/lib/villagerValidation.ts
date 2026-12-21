import { ConvexError } from "convex/values";

export const FIELD_LIMITS = {
  fullName: 120,
  aadhaarDigits: 12,
  husbandAadhaarDigits: 4,
  voterId: 32,
  husbandVoterId: 24,
  referenceNo: 32,
  mobileDigits: 10,
  partNo: 30,
  serialNo: 30,
  locationField: 100,
} as const;

export interface RawVillagerInput {
  category: "my_villagers" | "other_villagers";
  wife: {
    fullName: string;
    aadhaar: string;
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

export function cleanText(val: string | undefined): string {
  return String(val ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

export function cleanUpper(val: string | undefined): string {
  return cleanText(val).toUpperCase();
}

export function maskAadhaar(aadhaar: string): string {
  const digits = aadhaar.replace(/\D/g, "");
  if (digits.length === 12) {
    return `XXXX XXXX ${digits.slice(8, 12)}`;
  }
  if (digits.length === 4) {
    return `XXXX XXXX ${digits}`;
  }
  return aadhaar ? "XXXX XXXX XXXX" : "";
}

/**
 * Deterministic keyed HMAC-SHA256 for exact 12-digit Aadhaar lookup.
 * Uses server-only AADHAAR_HASH_SECRET env var (never unsalted hash).
 */
export async function computeAadhaarHash(
  aadhaarDigits: string
): Promise<string | undefined> {
  if (aadhaarDigits.length !== 12) return undefined;
  const secret = process.env.AADHAAR_HASH_SECRET;
  if (!secret) return undefined;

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

export async function validateAndNormalizeVillager(input: RawVillagerInput) {
  const wifeFullName = cleanText(input.wife.fullName);
  if (wifeFullName.length > FIELD_LIMITS.fullName) {
    throw new ConvexError("Wife full name exceeds maximum length (120).");
  }

  const wifeAadhaarRaw = cleanText(input.wife.aadhaar).replace(/\s/g, "");
  if (wifeAadhaarRaw && !/^\d{1,12}$/.test(wifeAadhaarRaw)) {
    throw new ConvexError("Wife Aadhaar must contain only digits (max 12).");
  }

  const wifeMobileRaw = cleanText(input.wife.mobile).replace(/\s/g, "");
  if (wifeMobileRaw && !/^\d{1,10}$/.test(wifeMobileRaw)) {
    throw new ConvexError("Mobile number must contain only digits (max 10).");
  }

  const rawVoterId = cleanUpper(input.wife.voterId);
  if (rawVoterId.length > FIELD_LIMITS.voterId) {
    throw new ConvexError("Wife Voter ID exceeds maximum length (32).");
  }

  const rawRefNo = cleanUpper(input.wife.referenceNo);
  if (rawRefNo.length > FIELD_LIMITS.referenceNo) {
    throw new ConvexError("Reference number exceeds maximum length (32).");
  }

  const partNo = cleanText(input.wife.partNo);
  if (partNo.length > FIELD_LIMITS.partNo) {
    throw new ConvexError("Part number exceeds maximum length (30).");
  }

  const serialNo = cleanText(input.wife.serialNo);
  if (serialNo.length > FIELD_LIMITS.serialNo) {
    throw new ConvexError("Serial number exceeds maximum length (30).");
  }

  const husbandFullName = cleanText(input.husband.fullName);
  if (husbandFullName.length > FIELD_LIMITS.fullName) {
    throw new ConvexError("Husband full name exceeds maximum length (120).");
  }

  const husbandAadhaarRaw = cleanText(input.husband.aadhaarLast4).replace(
    /\s/g,
    ""
  );
  if (husbandAadhaarRaw && !/^\d{1,4}$/.test(husbandAadhaarRaw)) {
    throw new ConvexError(
      "Husband Aadhaar must contain only the last 4 digits."
    );
  }

  const husbandVoterId = cleanUpper(input.husband.voterId);
  if (husbandVoterId.length > FIELD_LIMITS.husbandVoterId) {
    throw new ConvexError("Husband Voter ID exceeds maximum length (24).");
  }

  const voterIdType: "epic" | "reference" =
    input.wife.voterIdType === "reference" || (!rawVoterId && Boolean(rawRefNo))
      ? "reference"
      : "epic";

  const wife = {
    fullName: wifeFullName,
    aadhaar: wifeAadhaarRaw,
    voterId: rawVoterId,
    referenceNo: rawRefNo,
    voterIdType,
    mobile: wifeMobileRaw,
    partNo,
    serialNo,
  };

  const husband = {
    fullName: husbandFullName,
    aadhaarLast4: husbandAadhaarRaw,
    voterId: husbandVoterId,
  };

  let location:
    | {
        district: string;
        tehsil: string;
        block: string;
        gramPanchayat: string;
        village: string;
      }
    | undefined;

  if (input.category === "other_villagers") {
    const loc = {
      district: cleanText(input.location?.district),
      tehsil: cleanText(input.location?.tehsil),
      block: cleanText(input.location?.block),
      gramPanchayat: cleanText(input.location?.gramPanchayat),
      village: cleanText(input.location?.village),
    };
    for (const [key, val] of Object.entries(loc)) {
      if (val.length > FIELD_LIMITS.locationField) {
        throw new ConvexError(`Location field "${key}" exceeds 100 characters.`);
      }
    }
    location = loc;
  }

  const titleSortKey = (() => {
    if (wife.fullName && husband.fullName) {
      return `${wife.fullName} & ${husband.fullName}`.toLowerCase();
    }
    if (wife.fullName) return wife.fullName.toLowerCase();
    if (husband.fullName) return husband.fullName.toLowerCase();
    const fallback = wife.serialNo || wife.partNo;
    if (fallback) return `record #${fallback}`.toLowerCase();
    return "untitled record";
  })();

  // Intentionally EXCLUDES full 12-digit Aadhaar; only last 4 digits included
  const wifeAadhaarLast4 =
    wife.aadhaar.length >= 4 ? wife.aadhaar.slice(-4) : "";

  const searchText = [
    wife.fullName,
    wifeAadhaarLast4,
    wife.voterId,
    wife.referenceNo,
    wife.mobile,
    wife.partNo,
    wife.serialNo,
    husband.fullName,
    husband.aadhaarLast4,
    husband.voterId,
    location?.district ?? "",
    location?.tehsil ?? "",
    location?.block ?? "",
    location?.gramPanchayat ?? "",
    location?.village ?? "",
  ]
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .join(" ");

  const wifeAadhaarHash = await computeAadhaarHash(wife.aadhaar);

  const dedupeKey = (() => {
    if (wifeAadhaarHash) return `${input.category}:ah:${wifeAadhaarHash}`;
    if (wife.voterId) return `${input.category}:voter:${wife.voterId}`;
    if (wife.referenceNo) return `${input.category}:ref:${wife.referenceNo}`;
    return `${input.category}:name:${wife.fullName.toLowerCase()}|${husband.fullName.toLowerCase()}|${wife.mobile}`;
  })();

  return {
    wife,
    husband,
    location,
    hasReferenceNo: Boolean(wife.referenceNo),
    titleSortKey,
    searchText,
    wifeAadhaarHash,
    dedupeKey,
  };
}