"use client";

import { useRef, useState } from "react";
import { useConvex, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  Moon,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import {
  ClearDataModal,
  type ClearTarget,
} from "@/components/modals/clear-data-modal";
import { cleanText, cleanUpper, sanitizeDigits } from "@/lib/utils";
import { villagerFormSchema } from "@/lib/validations/villager";

type ImportStrategy = "add-all" | "skip-duplicates" | "update-matching";

const IMPORT_CHUNK_SIZE = 100;
const MAX_IMPORT_RECORDS = 5000;
const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB guard

interface ParsedImportRecord {
  category: "my_villagers" | "other_villagers";
  isCompleted?: boolean;
  isDisabled?: boolean;
  isPaid?: boolean;
  registrationRefNo?: string;
  createdAt?: number;
  updatedAt?: number;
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

function formatActionError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : "";
  if (raw.includes("ACCESS_DENIED")) {
    return "Access denied. Your account is not authorized to perform this action.";
  }
  if (raw.includes("UNAUTHENTICATED")) {
    return "Your session has expired. Please sign in again.";
  }
  return raw || fallback;
}

function parseTimestamp(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const ms = Date.parse(val);
    if (!Number.isNaN(ms)) return ms;
  }
  return undefined;
}

function normalizeCategoryValue(
  val: unknown
): "my_villagers" | "other_villagers" | undefined {
  if (typeof val !== "string") return undefined;
  const v = val.trim().toLowerCase();
  if (v === "my_villagers" || v === "myvillagers" || v === "my") {
    return "my_villagers";
  }
  if (v === "other_villagers" || v === "othervillagers" || v === "other") {
    return "other_villagers";
  }
  return undefined;
}

function normalizeImportedItem(
  raw: unknown,
  fallbackCategory?: "my_villagers" | "other_villagers"
): ParsedImportRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const locRaw =
    obj.location && typeof obj.location === "object"
      ? (obj.location as Record<string, unknown>)
      : {};

  const locationValues = {
    district: cleanText(locRaw.district ?? obj.district).slice(0, 100),
    tehsil: cleanText(locRaw.tehsil ?? obj.tehsil).slice(0, 100),
    block: cleanText(locRaw.block ?? obj.block).slice(0, 100),
    gramPanchayat: cleanText(
      locRaw.gramPanchayat ?? obj.gramPanchayat
    ).slice(0, 100),
    village: cleanText(locRaw.village ?? obj.village).slice(0, 100),
  };

  const hasLocationValues = Boolean(
    locationValues.district ||
      locationValues.tehsil ||
      locationValues.block ||
      locationValues.gramPanchayat ||
      locationValues.village
  );

  const category =
    normalizeCategoryValue(obj.category) ??
    fallbackCategory ??
    (hasLocationValues ? "other_villagers" : "my_villagers");

  const wifeRaw =
    obj.wife && typeof obj.wife === "object"
      ? (obj.wife as Record<string, unknown>)
      : {};
  const husbandRaw =
    obj.husband && typeof obj.husband === "object"
      ? (obj.husband as Record<string, unknown>)
      : {};
  const legacyWifeElection =
    obj.wifeElection && typeof obj.wifeElection === "object"
      ? (obj.wifeElection as Record<string, unknown>)
      : {};

  const rawVoterId = cleanUpper(wifeRaw.voterId ?? obj.wifeVoterId).slice(0, 32);
  const rawRefNo = cleanUpper(wifeRaw.referenceNo ?? obj.wifeReferenceNo).slice(
    0,
    32
  );
  const voterIdType: "epic" | "reference" =
    wifeRaw.voterIdType === "reference" || (!rawVoterId && Boolean(rawRefNo))
      ? "reference"
      : "epic";

  const wifeAadhaarDigits = sanitizeDigits(
    wifeRaw.aadhaar ?? obj.wifeAadhaar,
    12
  );
  const wifeMobileDigits = sanitizeDigits(
    wifeRaw.mobile ?? obj.wifeMobile,
    10
  );
  const husbandDigits = sanitizeDigits(
    husbandRaw.aadhaarLast4 ?? husbandRaw.aadhaar ?? obj.husbandAadhaar
  );
  const husbandLast4 =
    husbandDigits.length > 4 ? husbandDigits.slice(-4) : husbandDigits;

  const candidate = {
    category,
    wife: {
      fullName: cleanText(wifeRaw.fullName ?? obj.wifeName).slice(0, 120),
      aadhaar: wifeAadhaarDigits.length === 12 ? wifeAadhaarDigits : "",
      voterId: rawVoterId,
      referenceNo: rawRefNo,
      voterIdType,
      mobile: wifeMobileDigits.length === 10 ? wifeMobileDigits : "",
      partNo: cleanText(
        wifeRaw.partNo ?? legacyWifeElection.partNo ?? obj.partNo
      ).slice(0, 30),
      serialNo: cleanText(
        wifeRaw.serialNo ?? legacyWifeElection.serialNo ?? obj.serialNo
      ).slice(0, 30),
    },
    husband: {
      fullName: cleanText(husbandRaw.fullName ?? obj.husbandName).slice(0, 120),
      aadhaarLast4: husbandLast4.length === 4 ? husbandLast4 : "",
      voterId: cleanUpper(husbandRaw.voterId ?? obj.husbandVoterId).slice(0, 32),
    },
    location: category === "other_villagers" ? locationValues : undefined,
  };

  const validated = villagerFormSchema.safeParse(candidate);
  if (!validated.success) return null;

  const regRef = cleanUpper(obj.registrationRefNo).slice(0, 64);

  return {
    ...validated.data,
    isCompleted: Boolean(obj.isCompleted),
    isDisabled: Boolean(obj.isDisabled),
    isPaid: Boolean(obj.isPaid),
    registrationRefNo: regRef || undefined,
    createdAt: parseTimestamp(obj.createdAt),
    updatedAt: parseTimestamp(obj.updatedAt),
  };
}

function extractRawEntries(parsed: unknown): {
  entries: Array<{
    item: unknown;
    fallback?: "my_villagers" | "other_villagers";
  }>;
  foundEmptyContainer: boolean;
} {
  const entries: Array<{
    item: unknown;
    fallback?: "my_villagers" | "other_villagers";
  }> = [];
  let foundEmptyContainer = false;

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) foundEmptyContainer = true;
    for (const item of parsed) entries.push({ item });
    return { entries, foundEmptyContainer };
  }

  if (!parsed || typeof parsed !== "object") {
    return { entries, foundEmptyContainer };
  }

  const root = parsed as Record<string, unknown>;
  const container =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const rawTarget = normalizeCategoryValue(
    container.target ?? root.target ?? container.category ?? root.category
  );

  const arraySources: Array<{
    key: string;
    fallback?: "my_villagers" | "other_villagers";
  }> = [
    { key: "records", fallback: rawTarget },
    { key: "items", fallback: rawTarget },
    { key: "my_villagers", fallback: "my_villagers" },
    { key: "myVillagers", fallback: "my_villagers" },
    { key: "other_villagers", fallback: "other_villagers" },
    { key: "otherVillagers", fallback: "other_villagers" },
  ];

  for (const src of arraySources) {
    const val = container[src.key] ?? root[src.key];
    if (Array.isArray(val)) {
      if (val.length === 0) foundEmptyContainer = true;
      for (const item of val) {
        entries.push({ item, fallback: src.fallback });
      }
    }
  }

  if (
    entries.length === 0 &&
    !foundEmptyContainer &&
    (container.wife ||
      container.husband ||
      container.wifeName ||
      container.husbandName)
  ) {
    entries.push({ item: container, fallback: rawTarget });
  }

  return { entries, foundEmptyContainer };
}

export function SettingsView() {
  const convex = useConvex();
  const stats = useQuery(api.villagers.getDashboardStats);
  const prefs = useQuery(api.preferences.get);
  const updatePrefs = useMutation(api.preferences.update);
  const importBatch = useMutation(api.villagers.importBatch);

  const [exporting, setExporting] = useState<ClearTarget | null>(null);
  const [clearTarget, setClearTarget] = useState<ClearTarget | null>(null);

  // Import State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [validRecords, setValidRecords] = useState<ParsedImportRecord[]>([]);
  const [invalidCount, setInvalidCount] = useState(0);
  const [truncatedCount, setTruncatedCount] = useState(0);
  const [strategy, setStrategy] = useState<ImportStrategy>("skip-duplicates");
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [importSummary, setImportSummary] = useState<{
    added: number;
    updated: number;
    skipped: number;
  } | null>(null);

  const theme = prefs?.theme ?? "light";

  const handleSetTheme = async (nextTheme: "light" | "dark") => {
    try {
      await updatePrefs({ theme: nextTheme });
      toast.success(`Switched to ${nextTheme} theme`);
    } catch (err) {
      toast.error(formatActionError(err, "Could not save theme preference"));
    }
  };

  const handleExport = async (target: ClearTarget) => {
    if (exporting) return;
    setExporting(target);
    try {
      const allRecords: ParsedImportRecord[] = [];
      let cursor: string | null = null;
      let isDone = false;

      while (!isDone) {
        const page: FunctionReturnType<typeof api.villagers.exportRecordsPage> =
          await convex.query(api.villagers.exportRecordsPage, {
            target,
            paginationOpts: { numItems: 200, cursor },
          });

        for (const doc of page.page) {
          allRecords.push({
            category: doc.category,
            isCompleted: doc.isCompleted,
            isDisabled: doc.isDisabled,
            isPaid: Boolean(doc.isPaid),
            registrationRefNo: doc.registrationRefNo || undefined,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
            wife: {
              fullName: doc.wife.fullName,
              aadhaar: doc.wife.aadhaar,
              voterId: doc.wife.voterId,
              referenceNo: doc.wife.referenceNo,
              voterIdType: doc.wife.voterIdType,
              mobile: doc.wife.mobile,
              partNo: doc.wife.partNo,
              serialNo: doc.wife.serialNo,
            },
            husband: {
              fullName: doc.husband.fullName,
              aadhaarLast4: doc.husband.aadhaarLast4,
              voterId: doc.husband.voterId,
            },
            ...(doc.category === "other_villagers"
              ? {
                  location: {
                    district: doc.location?.district ?? "",
                    tehsil: doc.location?.tehsil ?? "",
                    block: doc.location?.block ?? "",
                    gramPanchayat: doc.location?.gramPanchayat ?? "",
                    village: doc.location?.village ?? "",
                  },
                }
              : {}),
          });
        }
        isDone = page.isDone;
        cursor = page.continueCursor;
      }

      const payload = {
        app: "FamilyDesk",
        version: 2,
        exportedAt: new Date().toISOString(),
        target,
        count: allRecords.length,
        records: allRecords,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `familydesk-${target}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success(`Exported ${allRecords.length} records`);
    } catch (err) {
      toast.error(formatActionError(err, "Export failed. Please try again."));
    } finally {
      setExporting(null);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportSummary(null);
    setTruncatedCount(0);

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setValidRecords([]);
      setInvalidCount(0);
      setImportFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.error("JSON file is too large (maximum 5 MB allowed).");
      return;
    }

    setImportFileName(file.name);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const { entries, foundEmptyContainer } = extractRawEntries(parsed);

      if (entries.length === 0) {
        setValidRecords([]);
        setInvalidCount(0);
        toast.error(
          foundEmptyContainer
            ? "This JSON file contains 0 records."
            : "No recognizable records found in this JSON file."
        );
        return;
      }

      const valid: ParsedImportRecord[] = [];
      let invalid = 0;

      for (const entry of entries) {
        const normalized = normalizeImportedItem(entry.item, entry.fallback);
        if (normalized) valid.push(normalized);
        else invalid++;
      }

      if (valid.length > MAX_IMPORT_RECORDS) {
        setTruncatedCount(valid.length - MAX_IMPORT_RECORDS);
        setValidRecords(valid.slice(0, MAX_IMPORT_RECORDS));
        toast.warning(
          `Only the first ${MAX_IMPORT_RECORDS} records can be imported per file.`
        );
      } else {
        setValidRecords(valid);
      }

      setInvalidCount(invalid);
    } catch {
      setValidRecords([]);
      setInvalidCount(0);
      setImportFileName(null);
      toast.error("Invalid JSON file format.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (validRecords.length === 0 || importing) return;
    setImporting(true);
    setImportProgress({ processed: 0, total: validRecords.length });

    let totalAdded = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    try {
      for (let i = 0; i < validRecords.length; i += IMPORT_CHUNK_SIZE) {
        const chunk = validRecords.slice(i, i + IMPORT_CHUNK_SIZE);
        const res = await importBatch({ strategy, records: chunk });
        totalAdded += res.added;
        totalUpdated += res.updated;
        totalSkipped += res.skipped;
        setImportProgress({
          processed: Math.min(i + chunk.length, validRecords.length),
          total: validRecords.length,
        });
      }

      setImportSummary({
        added: totalAdded,
        updated: totalUpdated,
        skipped: totalSkipped,
      });
      setValidRecords([]);
      setInvalidCount(0);
      setTruncatedCount(0);
      setImportFileName(null);
      toast.success(
        `Import complete: ${totalAdded} added, ${totalUpdated} updated, ${totalSkipped} skipped`
      );
    } catch (err) {
      toast.error(
        formatActionError(
          err,
          "Import failed. Please check the file and try again."
        )
      );
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  };

  return (
    <div className="max-w-[760px] space-y-5">
      {/* A. Theme */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Appearance
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-muted)]">
              Choose your preferred color theme. Synced across devices via
              Convex.
            </p>
          </div>

          <div
            role="group"
            aria-label="Theme selection"
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => handleSetTheme("light")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                theme === "light"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetTheme("dark")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                theme === "dark"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </section>

      {/* B. Convex Storage Information */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Convex Cloud Storage
        </h2>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Live counts of your private records stored securely in Convex.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: "Total Active", value: stats?.totalRecords ?? 0 },
            { label: "My Villagers", value: stats?.myVillagers ?? 0 },
            { label: "Other Villagers", value: stats?.otherVillagers ?? 0 },
            { label: "Completed", value: stats?.completed ?? 0 },
            { label: "Pending", value: stats?.pending ?? 0 },
            { label: "Disabled", value: stats?.disabled ?? 0 },
          ].map((metric) => (
            <div
              key={metric.label}
              className="flex flex-col gap-1 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-3"
            >
              <span className="text-xs text-[var(--text-muted)]">
                {metric.label}
              </span>
              <strong className="text-lg font-bold text-[var(--text-primary)]">
                {stats === undefined ? "—" : metric.value}
              </strong>
            </div>
          ))}
        </div>
      </section>

      {/* C. JSON Export */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          JSON Export
        </h2>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Download a portable backup of your own FamilyDesk records. Exported
          files contain unmasked citizen identifiers—keep them stored privately.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          {(
            [
              { target: "my_villagers", label: "Export My Villagers" },
              { target: "other_villagers", label: "Export Other Villagers" },
              { target: "all", label: "Export All Records" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.target}
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport(btn.target)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              {exporting === btn.target ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* D. JSON Import */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          JSON Import
        </h2>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Import up to {MAX_IMPORT_RECORDS.toLocaleString()} records per JSON
          file (max 5 MB, automatically uploaded in batches of{" "}
          {IMPORT_CHUNK_SIZE}).
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>Select JSON File</span>
          </button>

          {importFileName && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <FileJson className="h-4 w-4 text-[var(--accent)]" />
              <span>{importFileName}</span>
            </span>
          )}
        </div>

        {/* Preview Panel */}
        {(validRecords.length > 0 || invalidCount > 0) && (
          <div className="mt-4 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-[var(--success)]">
                Ready to import: {validRecords.length}
              </span>
              {invalidCount > 0 && (
                <span className="font-semibold text-[var(--danger)]">
                  Invalid skipped: {invalidCount}
                </span>
              )}
              {truncatedCount > 0 && (
                <span className="font-semibold text-[var(--warning)]">
                  Over limit skipped: {truncatedCount}
                </span>
              )}
            </div>

            {validRecords.length > 0 && (
              <>
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                  <label
                    htmlFor="import-strategy"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Duplicate handling
                  </label>
                  <select
                    id="import-strategy"
                    value={strategy}
                    onChange={(e) =>
                      setStrategy(e.target.value as ImportStrategy)
                    }
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <option value="skip-duplicates">Skip duplicates</option>
                    <option value="update-matching">
                      Update matching records
                    </option>
                    <option value="add-all">Add all valid records</option>
                  </select>
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={handleConfirmImport}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {importing && importProgress
                        ? `Importing ${importProgress.processed}/${importProgress.total}...`
                        : `Import ${validRecords.length} Records`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => {
                      setValidRecords([]);
                      setInvalidCount(0);
                      setTruncatedCount(0);
                      setImportFileName(null);
                    }}
                    className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {importSummary && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--success-soft)] px-4 py-3 text-sm font-medium text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Import finished — Added: {importSummary.added}, Updated:{" "}
              {importSummary.updated}, Skipped: {importSummary.skipped}
            </span>
          </div>
        )}
      </section>

      {/* E. Clear Data (Danger Zone) */}
      <section className="rounded-2xl border border-red-300/40 bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <h2 className="text-base font-bold text-[var(--danger)]">
          Clear Stored Data
        </h2>
        <p className="mt-0.5 text-sm text-[var(--text-muted)]">
          Permanently remove records from your Convex workspace. Protected by
          verification code.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setClearTarget("my_villagers")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300/40 px-3.5 text-sm font-semibold text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear My Villagers</span>
          </button>

          <button
            type="button"
            onClick={() => setClearTarget("other_villagers")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300/40 px-3.5 text-sm font-semibold text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear Other Villagers</span>
          </button>

          <button
            type="button"
            onClick={() => setClearTarget("all")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--danger)] px-3.5 text-sm font-semibold text-white transition hover:bg-[var(--danger-hover)]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      <ClearDataModal
        target={clearTarget}
        counts={{
          my: stats?.myVillagers ?? 0,
          other: stats?.otherVillagers ?? 0,
          all: stats?.allStoredCount ?? 0,
        }}
        onClose={() => setClearTarget(null)}
      />
    </div>
  );
}