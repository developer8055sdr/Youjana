"use client";

import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  Eye,
  EyeOff,
  Maximize2,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatDateTime, getRecordTitle } from "@/lib/utils";
import type { SafeVillagerRecord } from "./types";

interface RecordCardProps {
  record: SafeVillagerRecord;
  onToggleCompleted: (record: SafeVillagerRecord) => void;
  onTogglePaid: (record: SafeVillagerRecord) => void;
  onToggleDisabled: (record: SafeVillagerRecord) => void;
  onPreview: (record: SafeVillagerRecord) => void;
  onFocusView: (record: SafeVillagerRecord) => void;
  onEdit: (record: SafeVillagerRecord) => void;
  onDelete: (record: SafeVillagerRecord) => void;
}

export function RecordCard({
  record,
  onToggleCompleted,
  onTogglePaid,
  onToggleDisabled,
  onPreview,
  onFocusView,
  onEdit,
  onDelete,
}: RecordCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedRegRef, setCopiedRegRef] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const title = getRecordTitle(record);
  const isPaid = Boolean(record.isPaid);
  const regRefNo = (record.registrationRefNo ?? "").trim();

  const handleCopyRegRef = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!regRefNo) return;
    try {
      await navigator.clipboard.writeText(regRefNo);
      setCopiedRegRef(true);
      toast.success("Copied Registration Ref No.");
      window.setTimeout(() => setCopiedRegRef(false), 1500);
    } catch {
      toast.error("Could not copy reference number");
    }
  };

  const wifeRows: Array<{ label: string; value: string; isRef?: boolean }> = [];
  if (record.wife.aadhaarMasked) {
    wifeRows.push({ label: "Aadhaar", value: record.wife.aadhaarMasked });
  }
  if (record.wife.voterId) {
    wifeRows.push({ label: "Voter ID", value: record.wife.voterId });
  }
  if (record.wife.referenceNo) {
    wifeRows.push({
      label: "Ref No.",
      value: record.wife.referenceNo,
      isRef: true,
    });
  }
  if (record.wife.mobile) {
    wifeRows.push({ label: "Mobile", value: record.wife.mobile });
  }
  if (record.wife.partNo) {
    wifeRows.push({ label: "Part No", value: record.wife.partNo });
  }
  if (record.wife.serialNo) {
    wifeRows.push({ label: "Serial No", value: record.wife.serialNo });
  }

  const husbandRows: Array<{ label: string; value: string }> = [];
  if (record.husband.aadhaarLast4) {
    husbandRows.push({
      label: "Aadhaar",
      value: `XXXX XXXX ${record.husband.aadhaarLast4}`,
    });
  }
  if (record.husband.voterId) {
    husbandRows.push({ label: "Voter ID", value: record.husband.voterId });
  }

  const locationParts =
    record.category === "other_villagers" && record.location
      ? [
          record.location.village,
          record.location.gramPanchayat,
          record.location.block,
          record.location.tehsil,
          record.location.district,
        ].filter(Boolean)
      : [];

  return (
    <article
      className={cn(
        "relative flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] transition hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)]",
        record.isCompleted && "bg-[var(--bg-subtle)]",
        record.isDisabled && "border-dashed opacity-85"
      )}
    >
      {/* Top Header Section */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompleted(record);
            }}
            aria-label={
              record.isCompleted
                ? "Mark record as pending"
                : "Mark record as completed"
            }
            aria-pressed={record.isCompleted}
            title={
              record.isCompleted ? "Mark as pending" : "Mark as completed"
            }
            className={cn(
              "inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition",
              record.isCompleted
                ? "border-[var(--success)] bg-[var(--success)] text-white"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-transparent hover:border-[var(--success)]"
            )}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>

          <button
            type="button"
            onClick={() => onPreview(record)}
            className={cn(
              "truncate text-left text-[15px] font-semibold transition hover:text-[var(--accent)]",
              record.isCompleted
                ? "text-[var(--text-secondary)]"
                : "text-[var(--text-primary)]"
            )}
          >
            {title}
          </button>
        </div>

        {/* Right Header Badges + Menu */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Interactive Paid / Unpaid Badge */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePaid(record);
            }}
            aria-pressed={isPaid}
            title={
              isPaid
                ? "Paid — Click to mark Unpaid"
                : "Unpaid — Click to mark Paid"
            }
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
              isPaid
                ? "bg-[var(--success-soft)] text-[var(--success)] ring-1 ring-inset ring-emerald-500/25 hover:opacity-85"
                : "bg-[var(--warning-soft)] text-[var(--warning)] ring-1 ring-inset ring-amber-500/25 hover:opacity-85"
            )}
          >
            {isPaid ? (
              <BadgeCheck className="h-3 w-3 shrink-0" />
            ) : (
              <CircleDollarSign className="h-3 w-3 shrink-0" />
            )}
            <span>{isPaid ? "Paid" : "Unpaid"}</span>
          </button>

          {record.hasReferenceNo && (
            <span className="hidden rounded-full bg-[var(--ref-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ref-accent)] sm:inline-flex">
              Ref No.
            </span>
          )}

          {record.isCompleted && (
            <span className="hidden rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)] sm:inline-flex">
              Done
            </span>
          )}

          {record.isDisabled && (
            <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
              Disabled
            </span>
          )}

          {/* Three-Dot Menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              aria-label="Record actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-1 flex min-w-[172px] flex-col gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-md)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onPreview(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Eye className="h-4 w-4 text-[var(--text-muted)]" />
                  <span>View</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onFocusView(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Maximize2 className="h-4 w-4 text-[var(--text-muted)]" />
                  <span>Focus View</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Pencil className="h-4 w-4 text-[var(--text-muted)]" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTogglePaid(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {isPaid ? (
                    <>
                      <CircleDollarSign className="h-4 w-4 text-[var(--warning)]" />
                      <span>Mark as Unpaid</span>
                    </>
                  ) : (
                    <>
                      <BadgeCheck className="h-4 w-4 text-[var(--success)]" />
                      <span>Mark as Paid</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleDisabled(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {record.isDisabled ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                      <span>Enable Record</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4 text-[var(--warning)]" />
                      <span>Disable Record</span>
                    </>
                  )}
                </button>

                <div className="my-1 border-t border-[var(--border)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(record);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div
        onClick={() => onPreview(record)}
        className={cn(
          "flex cursor-pointer flex-col gap-2.5 p-3.5",
          record.isCompleted && "opacity-75"
        )}
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Wife Box */}
          <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-[var(--bg-wife-border)] bg-[var(--bg-wife)] px-3 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--wife-accent)]">
              Wife
            </span>
            {!record.wife.fullName && wifeRows.length === 0 ? (
              <span className="text-xs italic text-[var(--text-muted)]">
                No details added
              </span>
            ) : (
              <>
                {record.wife.fullName && (
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {record.wife.fullName}
                  </div>
                )}
                {wifeRows.length > 0 && (
                  <div className="flex flex-col gap-0.5">
                    {wifeRows.map((row) => (
                      <div
                        key={row.label}
                        className={cn(
                          "flex items-baseline justify-between gap-2 text-xs",
                          row.isRef && "font-semibold text-[var(--ref-accent)]"
                        )}
                      >
                        <span
                          className={cn(
                            "shrink-0",
                            !row.isRef && "text-[var(--text-muted)]"
                          )}
                        >
                          {row.label}
                        </span>
                        <span
                          className={cn(
                            "truncate text-right font-mono font-medium",
                            !row.isRef && "text-[var(--text-primary)]"
                          )}
                        >
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Husband Box */}
          <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-[var(--bg-husband-border)] bg-[var(--bg-husband)] px-3 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--husband-accent)]">
              Husband
            </span>
            {!record.husband.fullName && husbandRows.length === 0 ? (
              <span className="text-xs italic text-[var(--text-muted)]">
                No details added
              </span>
            ) : (
              <>
                {record.husband.fullName && (
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {record.husband.fullName}
                  </div>
                )}
                {husbandRows.length > 0 && (
                  <div className="flex flex-col gap-0.5">
                    {husbandRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-baseline justify-between gap-2 text-xs"
                      >
                        <span className="shrink-0 text-[var(--text-muted)]">
                          {row.label}
                        </span>
                        <span className="truncate text-right font-mono font-medium text-[var(--text-primary)]">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Location Bar (Other Villagers) */}
        {locationParts.length > 0 && (
          <div className="flex items-center gap-1.5 truncate rounded-lg border border-[var(--bg-location-border)] bg-[var(--bg-location)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
            <span className="shrink-0 font-bold text-[var(--location-accent)]">
              Location:
            </span>
            <span className="truncate">{locationParts.join(" · ")}</span>
          </div>
        )}

        {/* Bottom Registration Reference Bar (Direct Click-to-Copy) */}
        {regRefNo && (
          <button
            type="button"
            onClick={handleCopyRegRef}
            title="Click to copy Registration Reference Number"
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-[var(--success-soft)] px-3 py-2 text-left text-xs transition hover:opacity-90"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
              <span className="shrink-0 font-bold text-[var(--success)]">
                Done · Reg Ref:
              </span>
              <span className="truncate font-mono font-semibold text-[var(--text-primary)]">
                {regRefNo}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--success)]">
              {copiedRegRef ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </span>
          </button>
        )}

        {/* Updated Footer */}
        <div className="flex items-center justify-end text-[11px] text-[var(--text-muted)]">
          Updated {formatDateTime(record.updatedAt)}
        </div>
      </div>
    </article>
  );
}