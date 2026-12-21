"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { getRecordTitle } from "@/lib/utils";
import type { SafeVillagerRecord } from "@/components/villagers/types";

interface DeleteConfirmModalProps {
  record: SafeVillagerRecord | null;
  onClose: () => void;
  onConfirm: (record: SafeVillagerRecord) => Promise<void>;
}

export function DeleteConfirmModal({
  record,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);
  const mouseDownOnBackdrop = useRef(false);

  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [record, deleting, onClose]);

  if (!record) return null;

  const title = getRecordTitle(record);
  const categoryLabel =
    record.category === "my_villagers" ? "My Villagers" : "Other Villagers";

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirm(record);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onMouseDown={(e) => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          mouseDownOnBackdrop.current &&
          e.target === e.currentTarget &&
          !deleting
        ) {
          onClose();
        }
        mouseDownOnBackdrop.current = false;
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--backdrop)] p-4"
    >
      <div className="w-full max-w-[430px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2
            id="delete-modal-title"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            Delete Record?
          </h2>
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Permanently delete{" "}
            <strong className="font-semibold text-[var(--text-primary)]">
              &ldquo;{title}&rdquo;
            </strong>{" "}
            from {categoryLabel}? This action cannot be undone.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--danger)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--danger-hover)] disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            <span>{deleting ? "Deleting..." : "Confirm Delete"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}