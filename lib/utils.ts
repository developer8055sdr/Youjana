import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function cleanText(val: unknown): string {
  return String(val ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

export function cleanUpper(val: unknown): string {
  return cleanText(val).toUpperCase();
}

export function sanitizeDigits(val: unknown, maxLen?: number): string {
  const digits = String(val ?? "").replace(/\D/g, "");
  return typeof maxLen === "number" ? digits.slice(0, maxLen) : digits;
}

export function normalizeIdDigits(
  val: unknown,
  mode: "full12" | "last4" = "full12"
): string {
  const digits = sanitizeDigits(val);
  if (mode === "last4") {
    return digits.length > 4 ? digits.slice(-4) : digits;
  }
  return digits.slice(0, 12);
}

export function formatAadhaarDisplay(raw: string, revealed: boolean): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return "";
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length === 12) {
    if (revealed) {
      return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
    }
    return `XXXX XXXX ${digits.slice(8, 12)}`;
  }
  if (digits.length === 4) {
    return `XXXX XXXX ${digits}`;
  }
  return cleaned;
}

export function formatDateTime(timestamp: number | string | undefined): string {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export interface RecordTitleInput {
  wife?: {
    fullName?: string;
    partNo?: string;
    serialNo?: string;
  };
  husband?: {
    fullName?: string;
  };
}

export function getRecordTitle(record: RecordTitleInput): string {
  const w = cleanText(record.wife?.fullName);
  const h = cleanText(record.husband?.fullName);
  if (w && h) return `${w} & ${h}`;
  if (w) return w;
  if (h) return h;
  const partOrSerial = cleanText(record.wife?.serialNo || record.wife?.partNo);
  if (partOrSerial) return `Record #${partOrSerial}`;
  return "Untitled Record";
}