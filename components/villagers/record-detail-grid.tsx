"use client";

import { useState } from "react";
import { useConvex } from "convex/react";
import { Check, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { cn, formatAadhaarDisplay, sanitizeDigits } from "@/lib/utils";
import type { SafeVillagerRecord } from "./types";

interface RecordDetailGridProps {
  record: SafeVillagerRecord;
  largeText?: boolean;
}

interface DetailRowProps {
  label: string;
  value: string;
  copyValue?: string;
  mono?: boolean;
  largeText?: boolean;
}

function DetailRow({
  label,
  value,
  copyValue,
  mono = false,
  largeText = false,
}: DetailRowProps) {
  const [copied, setCopied] = useState(false);
  const cleaned = value.trim();
  const textToCopy = (copyValue ?? cleaned).trim();

  const handleCopy = async () => {
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast.success(`Copied ${label}`);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]",
        largeText ? "px-3.5 py-3" : "px-3 py-2"
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {label}
        </span>
        <span
          className={cn(
            "break-words font-semibold",
            largeText ? "text-base" : "text-sm",
            mono && "font-mono",
            cleaned
              ? "text-[var(--text-primary)]"
              : "font-normal text-[var(--text-muted)]"
          )}
        >
          {cleaned || "—"}
        </span>
      </div>

      {textToCopy && (
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--success)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      )}
    </div>
  );
}

interface WifeAadhaarRowProps {
  record: SafeVillagerRecord;
  largeText?: boolean;
}

function WifeAadhaarRow({ record, largeText = false }: WifeAadhaarRowProps) {
  const convex = useConvex();
  const [revealed, setRevealed] = useState(false);
  const [fullAadhaar, setFullAadhaar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasValue = Boolean(record.wife.aadhaarMasked);

  const fetchFullAadhaar = async (): Promise<string | null> => {
    if (fullAadhaar !== null) return fullAadhaar;
    setLoading(true);
    try {
      const res = await convex.query(api.villagers.getSensitiveAadhaar, {
        id: record._id,
      });
      const digits = sanitizeDigits(res.aadhaar, 12);
      setFullAadhaar(digits);
      return digits;
    } catch {
      toast.error("Could not load Aadhaar number");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleToggleReveal = async () => {
    if (revealed) {
      setRevealed(false);
      return;
    }
    const value = await fetchFullAadhaar();
    if (value) {
      setRevealed(true);
    }
  };

  const handleCopy = async () => {
    const value = await fetchFullAadhaar();
    const cleanDigits = sanitizeDigits(value, 12);
    if (!cleanDigits) return;
    try {
      await navigator.clipboard.writeText(cleanDigits);
      setCopied(true);
      toast.success("Copied Aadhaar Number");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const displayValue = !hasValue
    ? "—"
    : revealed && fullAadhaar
      ? formatAadhaarDisplay(fullAadhaar, true)
      : record.wife.aadhaarMasked;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]",
        largeText ? "px-3.5 py-3" : "px-3 py-2"
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          Aadhaar Number
        </span>
        <span
          className={cn(
            "break-words font-mono font-semibold",
            largeText ? "text-base" : "text-sm",
            hasValue
              ? "text-[var(--text-primary)]"
              : "font-normal text-[var(--text-muted)]"
          )}
        >
          {displayValue}
        </span>
      </div>

      {hasValue && (
        <div className="flex shrink-0 items-center gap-1.5">
          {record.wife.hasFullAadhaar && (
            <button
              type="button"
              disabled={loading}
              onClick={handleToggleReveal}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : revealed ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{revealed ? "Hide" : "Show"}</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleCopy}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function RecordDetailGrid({
  record,
  largeText = false,
}: RecordDetailGridProps) {
  const husbandLast4 = sanitizeDigits(record.husband.aadhaarLast4).slice(-4);
  const regRefNo = (record.registrationRefNo ?? "").trim();

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Registration Reference Panel (Shown when present) */}
      {regRefNo && (
        <section className="flex flex-col gap-2.5 rounded-xl border border-emerald-500/30 bg-[var(--success-soft)] p-4 md:col-span-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--success)]">
            Registration Status — Done
          </h3>
          <DetailRow
            label="Registration Reference No."
            value={regRefNo}
            mono
            largeText={largeText}
          />
        </section>
      )}

      {/* Wife Panel */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-[var(--bg-wife-border)] bg-[var(--bg-wife)] p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--wife-accent)]">
          Wife Information
        </h3>
        <div className="flex flex-col gap-2">
          <DetailRow
            label="Full Name"
            value={record.wife.fullName}
            largeText={largeText}
          />
          <WifeAadhaarRow record={record} largeText={largeText} />
          {record.hasReferenceNo ? (
            <>
              <DetailRow
                label="Reference No. (Form 6)"
                value={record.wife.referenceNo}
                mono
                largeText={largeText}
              />
              {record.wife.voterId && (
                <DetailRow
                  label="Voter ID / EPIC"
                  value={record.wife.voterId}
                  mono
                  largeText={largeText}
                />
              )}
            </>
          ) : (
            <DetailRow
              label="Voter ID / EPIC"
              value={record.wife.voterId}
              mono
              largeText={largeText}
            />
          )}
          <DetailRow
            label="Mobile Number"
            value={record.wife.mobile}
            copyValue={sanitizeDigits(record.wife.mobile, 10)}
            mono
            largeText={largeText}
          />
          <DetailRow
            label="Wife Part Number"
            value={record.wife.partNo}
            mono
            largeText={largeText}
          />
          <DetailRow
            label="Wife Serial Number"
            value={record.wife.serialNo}
            mono
            largeText={largeText}
          />
        </div>
      </section>

      {/* Husband Panel */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-[var(--bg-husband-border)] bg-[var(--bg-husband)] p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--husband-accent)]">
          Husband Information
        </h3>
        <div className="flex flex-col gap-2">
          <DetailRow
            label="Full Name"
            value={record.husband.fullName}
            largeText={largeText}
          />
          <DetailRow
            label="Aadhaar (Last 4 Digits)"
            value={husbandLast4 ? `XXXX XXXX ${husbandLast4}` : ""}
            copyValue={husbandLast4}
            mono
            largeText={largeText}
          />
          <DetailRow
            label="Voter ID / EPIC"
            value={record.husband.voterId}
            mono
            largeText={largeText}
          />
        </div>
      </section>

      {/* Location Panel (Other Villagers Only) */}
      {record.category === "other_villagers" && (
        <section className="flex flex-col gap-2.5 rounded-xl border border-[var(--bg-location-border)] bg-[var(--bg-location)] p-4 md:col-span-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--location-accent)]">
            Location Details
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <DetailRow
              label="District / Janpad"
              value={record.location?.district ?? ""}
              largeText={largeText}
            />
            <DetailRow
              label="Tehsil"
              value={record.location?.tehsil ?? ""}
              largeText={largeText}
            />
            <DetailRow
              label="Block"
              value={record.location?.block ?? ""}
              largeText={largeText}
            />
            <DetailRow
              label="Gram Panchayat"
              value={record.location?.gramPanchayat ?? ""}
              largeText={largeText}
            />
            <DetailRow
              label="Village"
              value={record.location?.village ?? ""}
              largeText={largeText}
            />
          </div>
        </section>
      )}
    </div>
  );
}