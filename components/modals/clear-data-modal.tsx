"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";

export type ClearTarget = "my_villagers" | "other_villagers" | "all";

interface ClearDataModalProps {
  target: ClearTarget | null;
  counts: {
    my: number;
    other: number;
    all: number;
  };
  onClose: () => void;
}

const CAPTCHA_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCaptchaCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CAPTCHA_CHARS.charAt(
      Math.floor(Math.random() * CAPTCHA_CHARS.length)
    );
  }
  return code;
}

export function ClearDataModal({
  target,
  counts,
  onClose,
}: ClearDataModalProps) {
  if (!target) return null;
  return (
    <ClearDataModalContent
      key={target}
      target={target}
      counts={counts}
      onClose={onClose}
    />
  );
}

function ClearDataModalContent({
  target,
  counts,
  onClose,
}: {
  target: ClearTarget;
  counts: { my: number; other: number; all: number };
  onClose: () => void;
}) {
  const clearBatch = useMutation(api.villagers.clearByTargetBatch);

  const [captchaCode, setCaptchaCode] = useState(() => generateCaptchaCode(6));
  const [inputValue, setInputValue] = useState("");
  const [clearing, setClearing] = useState(false);
  const mouseDownOnBackdrop = useRef(false);

  const refreshCaptcha = useCallback(() => {
    setCaptchaCode(generateCaptchaCode(6));
    setInputValue("");
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !clearing) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearing, onClose]);

  const isMatched =
    captchaCode.length === 6 && inputValue.toUpperCase() === captchaCode;
  const isMismatch =
    inputValue.length === 6 && inputValue.toUpperCase() !== captchaCode;

  const title =
    target === "my_villagers"
      ? "Clear My Villagers"
      : target === "other_villagers"
        ? "Clear Other Villagers"
        : "Clear All Data";

  const message =
    target === "my_villagers"
      ? `Enter the verification code below to permanently remove all ${counts.my} My Villagers records.`
      : target === "other_villagers"
        ? `Enter the verification code below to permanently remove all ${counts.other} Other Villagers records.`
        : `Enter the verification code below to permanently remove all ${counts.all} saved records. Your Google account will NOT be affected.`;

  const handleConfirm = async () => {
    if (!isMatched || clearing) return;
    setClearing(true);
    try {
      let totalDeleted = 0;
      let hasMore = true;

      while (hasMore) {
        const res = await clearBatch({ target });
        totalDeleted += res.deletedCount;
        hasMore = res.hasMore;
      }

      toast.success(
        totalDeleted > 0
          ? `Cleared ${totalDeleted} ${totalDeleted === 1 ? "record" : "records"}`
          : "No records to clear"
      );
      onClose();
    } catch {
      toast.error("Failed to clear data. Please try again.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-title"
      onMouseDown={(e) => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          mouseDownOnBackdrop.current &&
          e.target === e.currentTarget &&
          !clearing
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
            id="clear-data-title"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            {title}
          </h2>
          <button
            type="button"
            disabled={clearing}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {message}
          </p>

          <div className="flex items-center gap-2.5">
            <div
              aria-label="Verification code"
              className="flex min-h-[50px] flex-1 select-none items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2"
            >
              <span className="font-mono text-xl font-extrabold tracking-[0.34em] text-[var(--text-primary)] line-through decoration-[var(--border-strong)]">
                {captchaCode}
              </span>
            </div>

            <button
              type="button"
              disabled={clearing}
              onClick={refreshCaptcha}
              aria-label="Generate new verification code"
              title="New code"
              className="inline-flex h-[50px] w-[46px] shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label
              htmlFor="clear-captcha-input"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Verification Code
            </label>
            <input
              id="clear-captcha-input"
              type="text"
              maxLength={6}
              disabled={clearing}
              value={inputValue}
              onChange={(e) => {
                const cleaned = e.target.value
                  .replace(/[^a-zA-Z0-9]/g, "")
                  .toUpperCase()
                  .slice(0, 6);
                setInputValue(cleaned);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && isMatched && !clearing) {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              placeholder="Enter 6-character code"
              autoComplete="off"
              spellCheck={false}
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-semibold uppercase tracking-[0.2em] text-[var(--text-primary)] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
            />
            <p className="mt-1.5 min-h-[16px] text-xs font-medium">
              {isMatched && (
                <span className="text-[var(--success)]">
                  Verification code matched
                </span>
              )}
              {isMismatch && (
                <span className="text-[var(--danger)]">
                  Code does not match. Please try again.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
          <button
            type="button"
            disabled={clearing}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isMatched || clearing}
            onClick={handleConfirm}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--danger)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--danger-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {clearing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            <span>{clearing ? "Clearing..." : "Confirm Clear"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}