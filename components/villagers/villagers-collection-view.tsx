"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, usePaginatedQuery } from "convex/react";
import { Loader2, Plus, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { DeleteConfirmModal } from "@/components/modals/delete-confirm-modal";
import { FocusViewOverlay } from "@/components/modals/focus-view-overlay";
import { RecordFormModal } from "@/components/modals/record-form-modal";
import { RecordPreviewModal } from "@/components/modals/record-preview-modal";
import { RecordCard } from "./record-card";
import type {
  SafeVillagerRecord,
  VillagerCategory,
  VillagerSort,
  VillagerStatusFilter,
  VillagerVisibility,
} from "./types";

interface VillagersCollectionViewProps {
  category: VillagerCategory;
}

function getFriendlyMutationError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (msg.includes("ACCESS_DENIED")) {
    return "Access denied. Your account is not authorized to modify records.";
  }
  if (msg.includes("UNAUTHENTICATED")) {
    return "Session expired. Please sign in again.";
  }
  return fallback;
}

export function VillagersCollectionView({
  category,
}: VillagersCollectionViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<VillagerStatusFilter>("all");
  const [visibility, setVisibility] = useState<VillagerVisibility>("active");
  const [sort, setSort] = useState<VillagerSort>("newest");

  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<SafeVillagerRecord | null>(
    null
  );
  const [previewRecordState, setPreviewRecordState] =
    useState<SafeVillagerRecord | null>(null);
  const [focusRecordState, setFocusRecordState] =
    useState<SafeVillagerRecord | null>(null);
  const [deletingRecord, setDeletingRecord] =
    useState<SafeVillagerRecord | null>(null);

  const toggleCompleted = useMutation(api.villagers.toggleCompleted);
  const togglePaid = useMutation(api.villagers.togglePaid);
  const toggleDisabled = useMutation(api.villagers.toggleDisabled);
  const removeRecord = useMutation(api.villagers.remove);

  // Debounce live search (250ms)
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Open Add Modal automatically if Topbar "+ Add" navigated with ?add=1
  const isAddParam = searchParams.get("add") === "1";
  const effectiveFormOpen = formOpen || isAddParam;

  const { results, status: paginationStatus, loadMore } = usePaginatedQuery(
    api.villagers.list,
    {
      category,
      search: debouncedSearch || undefined,
      status,
      visibility,
      sort,
    },
    { initialNumItems: 20 }
  );

  // Keep Preview & Focus View live-synced without closing if a filter excludes the updated record
  const previewRecord = previewRecordState
    ? (results.find((r) => r._id === previewRecordState._id) ??
      previewRecordState)
    : null;

  const focusRecord = focusRecordState
    ? (results.find((r) => r._id === focusRecordState._id) ?? focusRecordState)
    : null;

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== "all" ||
    sort !== "newest" ||
    visibility !== "active";

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatus("all");
    setVisibility("active");
    setSort("newest");
  };

  const handleToggleCompleted = async (record: SafeVillagerRecord) => {
    try {
      const next = await toggleCompleted({ id: record._id });
      setPreviewRecordState((prev) =>
        prev && prev._id === record._id ? { ...prev, isCompleted: next } : prev
      );
      setFocusRecordState((prev) =>
        prev && prev._id === record._id ? { ...prev, isCompleted: next } : prev
      );
      toast.success(next ? "Marked as completed" : "Marked as pending");
    } catch (err) {
      toast.error(
        getFriendlyMutationError(err, "Could not update completion status")
      );
    }
  };

  const handleTogglePaid = async (record: SafeVillagerRecord) => {
    try {
      const next = await togglePaid({ id: record._id });
      setPreviewRecordState((prev) =>
        prev && prev._id === record._id ? { ...prev, isPaid: next } : prev
      );
      setFocusRecordState((prev) =>
        prev && prev._id === record._id ? { ...prev, isPaid: next } : prev
      );
      toast.success(next ? "Marked as Paid" : "Marked as Unpaid");
    } catch (err) {
      toast.error(
        getFriendlyMutationError(err, "Could not update payment status")
      );
    }
  };

  const handleToggleDisabled = async (record: SafeVillagerRecord) => {
    try {
      const next = await toggleDisabled({ id: record._id });
      toast.success(next ? "Record disabled" : "Record enabled");
    } catch (err) {
      toast.error(
        getFriendlyMutationError(err, "Could not update record status")
      );
    }
  };

  const handleConfirmDelete = async (record: SafeVillagerRecord) => {
    try {
      await removeRecord({ id: record._id });
      if (previewRecordState?._id === record._id) setPreviewRecordState(null);
      if (focusRecordState?._id === record._id) setFocusRecordState(null);
      toast.success("Record deleted");
    } catch (err) {
      toast.error(getFriendlyMutationError(err, "Could not delete record"));
    }
  };

  const label =
    category === "my_villagers" ? "My Villagers" : "Other Villagers";

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              category === "my_villagers"
                ? "Search name, Voter ID, Ref No, mobile, part/serial, or 12-digit Aadhaar..."
                : "Search name, ID, Ref No, district, tehsil, block, village..."
            }
            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Record visibility"
            className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setVisibility("active")}
              className={`h-8 rounded-md px-3 text-xs font-semibold transition ${
                visibility === "active"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setVisibility("disabled")}
              className={`h-8 rounded-md px-3 text-xs font-semibold transition ${
                visibility === "disabled"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Disabled
            </button>
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as VillagerStatusFilter)}
            aria-label="Filter by status"
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="ref-only">Reference No. Only</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as VillagerSort)}
            disabled={debouncedSearch.length > 0}
            title={
              debouncedSearch.length > 0
                ? "Search results are ordered by relevance"
                : "Sort records"
            }
            aria-label="Sort records"
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name-asc">Name A–Z</option>
            <option value="name-desc">Name Z–A</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Meta Bar */}
      <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
        <span>
          {paginationStatus === "LoadingFirstPage"
            ? "Loading records..."
            : `${results.length} ${results.length === 1 ? "record" : "records"} loaded`}
          {debouncedSearch ? " (ordered by relevance)" : ""}
        </span>
      </div>

      {/* Loading Skeletons */}
      {paginationStatus === "LoadingFirstPage" ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4"
            >
              <div className="h-5 w-40 rounded bg-[var(--bg-subtle)]" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="h-24 rounded-xl bg-[var(--bg-subtle)]" />
                <div className="h-24 rounded-xl bg-[var(--bg-subtle)]" />
              </div>
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {debouncedSearch || status !== "all"
              ? "No matching records found"
              : visibility === "disabled"
                ? `No disabled ${label} records`
                : `No ${label} records yet`}
          </p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {debouncedSearch || status !== "all"
              ? "Try a different search term or reset your filters."
              : visibility === "disabled"
                ? "Disabled records will appear here so you can re-enable them anytime."
                : "Click Add Record to save your first entry."}
          </p>
          {visibility === "active" && !debouncedSearch && status === "all" && (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Record</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {results.map((record) => (
              <RecordCard
                key={record._id}
                record={record}
                onToggleCompleted={handleToggleCompleted}
                onTogglePaid={handleTogglePaid}
                onToggleDisabled={handleToggleDisabled}
                onPreview={(rec) => setPreviewRecordState(rec)}
                onFocusView={(rec) => setFocusRecordState(rec)}
                onEdit={(rec) => {
                  setEditingRecord(rec);
                  setFormOpen(true);
                }}
                onDelete={(rec) => setDeletingRecord(rec)}
              />
            ))}
          </div>

          {paginationStatus === "CanLoadMore" && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => loadMore(20)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:bg-[var(--bg-subtle)]"
              >
                Load More Records
              </button>
            </div>
          )}

          {paginationStatus === "LoadingMore" && (
            <div className="flex items-center justify-center gap-2 py-3 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading more...</span>
            </div>
          )}
        </>
      )}

      {/* Modals & Focus View */}
      <RecordFormModal
        open={effectiveFormOpen}
        defaultCategory={category}
        editingRecord={isAddParam ? null : editingRecord}
        onClose={() => {
          setFormOpen(false);
          setEditingRecord(null);
          if (isAddParam) {
            const basePath =
              category === "my_villagers"
                ? "/my-villagers"
                : "/other-villagers";
            router.replace(basePath);
          }
        }}
      />

      <RecordPreviewModal
        record={previewRecord}
        onClose={() => setPreviewRecordState(null)}
        onToggleCompleted={handleToggleCompleted}
        onTogglePaid={handleTogglePaid}
        onFocusView={(rec) => {
          setPreviewRecordState(null);
          setFocusRecordState(rec);
        }}
        onEdit={(rec) => {
          setPreviewRecordState(null);
          setEditingRecord(rec);
          setFormOpen(true);
        }}
        onDelete={(rec) => {
          setPreviewRecordState(null);
          setDeletingRecord(rec);
        }}
      />

      <FocusViewOverlay
        record={focusRecord}
        onTogglePaid={handleTogglePaid}
        onClose={() => setFocusRecordState(null)}
      />

      <DeleteConfirmModal
        record={deletingRecord}
        onClose={() => setDeletingRecord(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}