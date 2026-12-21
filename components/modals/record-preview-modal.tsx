"use client";

import { useEffect, useRef } from "react";
import {
  BadgeCheck,
  CircleDollarSign,
  Maximize2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { cn, formatDateTime, getRecordTitle } from "@/lib/utils";
import { RecordDetailGrid } from "@/components/villagers/record-detail-grid";
import type { SafeVillagerRecord } from "@/components/villagers/types";

interface RecordPreviewModalProps {
  record: SafeVillagerRecord | null;
  onClose: () => void;
  onToggleCompleted: (record: SafeVillagerRecord) => void;
  onTogglePaid: (record: SafeVillagerRecord) => void;
  onFocusView: (record: SafeVillagerRecord) => void;
  onEdit: (record: SafeVillagerRecord) => void;
  onDelete: (record: SafeVillagerRecord) => void;
}

export function RecordPreviewModal({
  record,
  onClose,
  onToggleCompleted,
  onTogglePaid,
  onFocusView,
  onEdit,
  onDelete,
}: RecordPreviewModalProps) {
  const mouseDownOnBackdrop = useRef(false);

  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const title = getRecordTitle(record);
  const isPaid = Boolean(record.isPaid);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onMouseDown={(e) => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (mouseDownOnBackdrop.current && e.target === e.currentTarget) {
          onClose();
        }
        mouseDownOnBackdrop.current = false;
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop)] p-3 sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-[740px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)]">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center rounded-full bg-[var(--accent-soft)] px-2.5 text-xs font-semibold text-[var(--accent)]">
                {record.category === "my_villagers"
                  ? "My Villagers"
                  : "Other Villagers"}
              </span>

              <button
                type="button"
                onClick={() => onTogglePaid(record)}
                title="Toggle paid status"
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition",
                  isPaid
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--warning-soft)] text-[var(--warning)]"
                )}
              >
                {isPaid ? (
                  <BadgeCheck className="h-3.5 w-3.5" />
                ) : (
                  <CircleDollarSign className="h-3.5 w-3.5" />
                )}
                <span>{isPaid ? "Paid" : "Unpaid"}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompleted(record)}
                title="Toggle completion status"
                className={cn(
                  "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold transition",
                  record.isCompleted
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--warning-soft)] text-[var(--warning)]"
                )}
              >
                {record.isCompleted ? "Completed" : "Pending"}
              </button>

              {record.hasReferenceNo && (
                <span className="inline-flex h-6 items-center rounded-full bg-[var(--ref-soft)] px-2.5 text-xs font-semibold text-[var(--ref-accent)]">
                  Form 6 Ref
                </span>
              )}

              {record.isDisabled && (
                <span className="inline-flex h-6 items-center rounded-full bg-[var(--warning-soft)] px-2.5 text-xs font-semibold text-[var(--warning)]">
                  Disabled
                </span>
              )}
            </div>

            <h2
              id="preview-modal-title"
              className="truncate text-lg font-bold text-[var(--text-primary)]"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <RecordDetailGrid record={record} />
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5 sm:px-6">
          <span className="text-xs text-[var(--text-muted)]">
            Updated {formatDateTime(record.updatedAt)}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onFocusView(record)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Focus View</span>
            </button>

            <button
              type="button"
              onClick={() => onEdit(record)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              onClick={() => onDelete(record)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300/40 px-3.5 text-sm font-semibold text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}