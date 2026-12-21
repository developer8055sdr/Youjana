"use client";

import { useEffect, useRef } from "react";
import { BadgeCheck, CircleDollarSign, Minimize2 } from "lucide-react";
import { cn, getRecordTitle } from "@/lib/utils";
import { RecordDetailGrid } from "@/components/villagers/record-detail-grid";
import type { SafeVillagerRecord } from "@/components/villagers/types";

interface FocusViewOverlayProps {
  record: SafeVillagerRecord | null;
  onTogglePaid?: (record: SafeVillagerRecord) => void;
  onClose: () => void;
}

export function FocusViewOverlay({
  record,
  onTogglePaid,
  onClose,
}: FocusViewOverlayProps) {
  const enteredFullscreen = useRef(false);

  useEffect(() => {
    if (!record) return;

    enteredFullscreen.current = false;
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => {
          enteredFullscreen.current = true;
        })
        .catch(() => {
          enteredFullscreen.current = false;
        });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredFullscreen.current) {
        enteredFullscreen.current = false;
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [record, onClose]);

  if (!record) return null;

  const title = getRecordTitle(record);
  const isPaid = Boolean(record.isPaid);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-view-title"
      className="fixed inset-0 z-[70] overflow-y-auto bg-[var(--bg-page)]"
    >
      <div className="mx-auto flex max-w-[1040px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center rounded-full bg-[var(--accent-soft)] px-2.5 text-xs font-semibold text-[var(--accent)]">
                {record.category === "my_villagers"
                  ? "My Villagers"
                  : "Other Villagers"}
              </span>

              <button
                type="button"
                onClick={() => onTogglePaid?.(record)}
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

              <span
                className={cn(
                  "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold",
                  record.isCompleted
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--warning-soft)] text-[var(--warning)]"
                )}
              >
                {record.isCompleted ? "Completed" : "Pending"}
              </span>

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
              id="focus-view-title"
              className="text-2xl font-bold tracking-tight text-[var(--text-primary)]"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:bg-[var(--bg-subtle)]"
          >
            <Minimize2 className="h-4 w-4" />
            <span>Exit View</span>
          </button>
        </header>

        <RecordDetailGrid record={record} largeText />
      </div>
    </div>
  );
}