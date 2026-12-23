"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { cn, normalizeIdDigits, sanitizeDigits } from "@/lib/utils";
import { villagerFormSchema } from "@/lib/validations/villager";
import type {
  SafeVillagerRecord,
  VillagerCategory,
} from "@/components/villagers/types";

type FieldErrorKey =
  | "wife.fullName"
  | "wife.aadhaar"
  | "wife.voterId"
  | "wife.referenceNo"
  | "wife.mobile"
  | "wife.partNo"
  | "wife.serialNo"
  | "husband.fullName"
  | "husband.aadhaarLast4"
  | "husband.voterId";

interface RecordFormModalProps {
  open: boolean;
  defaultCategory: VillagerCategory;
  editingRecord?: SafeVillagerRecord | null;
  onClose: () => void;
}

export function RecordFormModal({
  open,
  defaultCategory,
  editingRecord,
  onClose,
}: RecordFormModalProps) {
  if (!open) return null;

  return (
    <RecordFormModalContent
      key={editingRecord?._id ?? `new-${defaultCategory}`}
      defaultCategory={defaultCategory}
      editingRecord={editingRecord ?? null}
      onClose={onClose}
    />
  );
}

function RecordFormModalContent({
  defaultCategory,
  editingRecord,
  onClose,
}: {
  defaultCategory: VillagerCategory;
  editingRecord: SafeVillagerRecord | null;
  onClose: () => void;
}) {
  const createRecord = useMutation(api.villagers.create);
  const updateRecord = useMutation(api.villagers.update);

  const sensitiveData = useQuery(
    api.villagers.getSensitiveAadhaar,
    editingRecord ? { id: editingRecord._id } : "skip"
  );

  const initialIsRef = Boolean(
    editingRecord &&
      editingRecord.wife.referenceNo &&
      !editingRecord.wife.voterId
  );

  const [category, setCategory] = useState<VillagerCategory>(
    editingRecord?.category ?? defaultCategory
  );
  const [isPaid, setIsPaid] = useState<boolean>(
    Boolean(editingRecord?.isPaid)
  );
  const [registrationRefNo, setRegistrationRefNo] = useState(
    editingRecord?.registrationRefNo ?? ""
  );
  const [wifeIdType, setWifeIdType] = useState<"epic" | "reference">(
    initialIsRef ? "reference" : "epic"
  );

  // Wife fields
  const [wifeName, setWifeName] = useState(editingRecord?.wife.fullName ?? "");
  const [wifeAadhaarDraft, setWifeAadhaarDraft] = useState<string | null>(null);
  const [wifeVoterOrRef, setWifeVoterOrRef] = useState(
    editingRecord
      ? initialIsRef
        ? editingRecord.wife.referenceNo
        : editingRecord.wife.voterId
      : ""
  );
  const [wifeMobile, setWifeMobile] = useState(editingRecord?.wife.mobile ?? "");
  const [wifePartNo, setWifePartNo] = useState(editingRecord?.wife.partNo ?? "");
  const [wifeSerialNo, setWifeSerialNo] = useState(
    editingRecord?.wife.serialNo ?? ""
  );

  // Husband fields
  const [husbandName, setHusbandName] = useState(
    editingRecord?.husband.fullName ?? ""
  );
  const [husbandAadhaar, setHusbandAadhaar] = useState(
    normalizeIdDigits(editingRecord?.husband.aadhaarLast4, "last4")
  );
  const [husbandVoterId, setHusbandVoterId] = useState(
    editingRecord?.husband.voterId ?? ""
  );

  // Location fields
  const [district, setDistrict] = useState(
    editingRecord?.location?.district ?? ""
  );
  const [tehsil, setTehsil] = useState(editingRecord?.location?.tehsil ?? "");
  const [block, setBlock] = useState(editingRecord?.location?.block ?? "");
  const [gramPanchayat, setGramPanchayat] = useState(
    editingRecord?.location?.gramPanchayat ?? ""
  );
  const [village, setVillage] = useState(editingRecord?.location?.village ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldErrorKey, string>>
  >({});
  const [serverError, setServerError] = useState<string | null>(null);

  const mouseDownOnBackdrop = useRef(false);
  const inputRefs = useRef<
    Partial<Record<FieldErrorKey, HTMLInputElement | null>>
  >({});

  const clearFieldError = (key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  const isEditing = Boolean(editingRecord);
  const isOther = category === "other_villagers";
  const waitingForAadhaar = isEditing && sensitiveData === undefined;
  const wifeAadhaarValue =
    wifeAadhaarDraft !== null
      ? wifeAadhaarDraft
      : normalizeIdDigits(sensitiveData?.aadhaar, "full12");

  const focusFirstInvalidField = (
    errors: Partial<Record<FieldErrorKey, string>>
  ) => {
    const order: FieldErrorKey[] = [
      "wife.fullName",
      "wife.aadhaar",
      "wife.voterId",
      "wife.referenceNo",
      "wife.mobile",
      "wife.partNo",
      "wife.serialNo",
      "husband.fullName",
      "husband.aadhaarLast4",
      "husband.voterId",
    ];
    for (const key of order) {
      if (errors[key]) {
        const el = inputRefs.current[key];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus();
        }
        break;
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || waitingForAadhaar) return;
    setServerError(null);

    const isRef = wifeIdType === "reference";
    const normalizedWifeAadhaar = normalizeIdDigits(wifeAadhaarValue, "full12");
    const normalizedWifeMobile = sanitizeDigits(wifeMobile, 10);
    const normalizedHusbandLast4 = normalizeIdDigits(husbandAadhaar, "last4");

    const nextErrors: Partial<Record<FieldErrorKey, string>> = {};

    if (
      normalizedWifeAadhaar.length > 0 &&
      normalizedWifeAadhaar.length !== 12
    ) {
      nextErrors["wife.aadhaar"] =
        "Please enter a valid 12-digit Aadhaar number.";
    }
    if (
      normalizedWifeMobile.length > 0 &&
      normalizedWifeMobile.length !== 10
    ) {
      nextErrors["wife.mobile"] =
        "Please enter a valid 10-digit mobile number.";
    }
    if (
      normalizedHusbandLast4.length > 0 &&
      normalizedHusbandLast4.length !== 4
    ) {
      nextErrors["husband.aadhaarLast4"] =
        "Please enter exactly the last 4 digits.";
    }

    const payload = {
      category,
      wife: {
        fullName: wifeName.trim(),
        aadhaar: normalizedWifeAadhaar,
        voterId: isRef ? "" : wifeVoterOrRef.trim().toUpperCase(),
        referenceNo: isRef ? wifeVoterOrRef.trim().toUpperCase() : "",
        voterIdType: (isRef && wifeVoterOrRef.trim() ? "reference" : "epic") as
          | "epic"
          | "reference",
        mobile: normalizedWifeMobile,
        partNo: wifePartNo.trim(),
        serialNo: wifeSerialNo.trim(),
      },
      husband: {
        fullName: husbandName.trim(),
        aadhaarLast4: normalizedHusbandLast4,
        voterId: husbandVoterId.trim().toUpperCase(),
      },
      location: isOther
        ? {
            district: district.trim(),
            tehsil: tehsil.trim(),
            block: block.trim(),
            gramPanchayat: gramPanchayat.trim(),
            village: village.trim(),
          }
        : undefined,
    };

    const parsed = villagerFormSchema.safeParse(payload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const pathKey = issue.path.join(".") as FieldErrorKey;
        if (pathKey && !nextErrors[pathKey]) {
          nextErrors[pathKey] = issue.message;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalidField(nextErrors);
      return;
    }

    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    setFieldErrors({});
    const cleanedRegRef = registrationRefNo.trim().toUpperCase();

    setSubmitting(true);
    try {
      if (editingRecord) {
        await updateRecord({
          id: editingRecord._id,
          isPaid,
          registrationRefNo: cleanedRegRef,
          wife: parsed.data.wife,
          husband: parsed.data.husband,
          location: parsed.data.location,
        });
        toast.success("Record updated");
      } else {
        await createRecord({
          category: parsed.data.category,
          isPaid,
          registrationRefNo: cleanedRegRef,
          wife: parsed.data.wife,
          husband: parsed.data.husband,
          location: parsed.data.location,
        });
        toast.success(
          `Saved to ${category === "my_villagers" ? "My Villagers" : "Other Villagers"}`
        );
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not save record.";
      setServerError(msg);
      toast.error("Failed to save record");
    } finally {
      setSubmitting(false);
    }
  };

  const getInputClass = (hasError = false, extra = "") =>
    cn(
      "h-10 w-full rounded-lg border bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:outline-none focus:ring-2",
      hasError
        ? "border-[var(--danger)] ring-2 ring-red-500/20 focus:border-[var(--danger)] focus:ring-red-500/25"
        : "border-[var(--border)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:ring-[var(--accent-soft)]",
      extra
    );

  const voterOrRefError =
    wifeIdType === "reference"
      ? fieldErrors["wife.referenceNo"]
      : fieldErrors["wife.voterId"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-modal-title"
      onMouseDown={(e) => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          mouseDownOnBackdrop.current &&
          e.target === e.currentTarget &&
          !submitting
        ) {
          onClose();
        }
        mouseDownOnBackdrop.current = false;
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop)] p-3 sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div>
            <h2
              id="record-modal-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              {isEditing ? "Edit Record" : "Add Record"}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              All fields are optional — fill only what you need.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
            {/* Category & Payment Status Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Category
                </span>
                {isEditing ? (
                  <span className="inline-flex h-6 items-center rounded-full bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)]">
                    {category === "my_villagers"
                      ? "My Villagers"
                      : "Other Villagers"}
                  </span>
                ) : (
                  <div
                    role="group"
                    aria-label="Record category"
                    className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setCategory("my_villagers")}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        !isOther
                          ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      My Villagers
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategory("other_villagers")}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        isOther
                          ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Other Villagers
                    </button>
                  </div>
                )}
              </div>

              {/* Payment Status Toggle */}
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Payment
                </span>
                <div
                  role="group"
                  aria-label="Payment status"
                  className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setIsPaid(false)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      !isPaid
                        ? "bg-[var(--warning-soft)] text-[var(--warning)] shadow-[var(--shadow-xs)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Unpaid
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaid(true)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      isPaid
                        ? "bg-[var(--success-soft)] text-[var(--success)] shadow-[var(--shadow-xs)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Paid
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="rounded-xl border border-[var(--bg-wife-border)] bg-[var(--bg-wife)] p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--wife-accent)]">
                Wife Information
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="wife-full-name"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Wife Full Name
                  </label>
                  <input
                    id="wife-full-name"
                    ref={(el) => {
                      inputRefs.current["wife.fullName"] = el;
                    }}
                    type="text"
                    value={wifeName}
                    onChange={(e) => {
                      setWifeName(e.target.value);
                      clearFieldError("wife.fullName");
                    }}
                    aria-invalid={Boolean(fieldErrors["wife.fullName"])}
                    aria-describedby={
                      fieldErrors["wife.fullName"]
                        ? "wife-full-name-error"
                        : undefined
                    }
                    placeholder="e.g., Sunita Devi"
                    className={getInputClass(
                      Boolean(fieldErrors["wife.fullName"])
                    )}
                  />
                  {fieldErrors["wife.fullName"] && (
                    <p
                      id="wife-full-name-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--danger)]"
                    >
                      {fieldErrors["wife.fullName"]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="wife-aadhaar"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Wife Aadhaar Number
                  </label>
                  <input
                    id="wife-aadhaar"
                    ref={(el) => {
                      inputRefs.current["wife.aadhaar"] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    disabled={waitingForAadhaar}
                    value={wifeAadhaarValue}
                    onChange={(e) => {
                      setWifeAadhaarDraft(
                        normalizeIdDigits(e.target.value, "full12")
                      );
                      clearFieldError("wife.aadhaar");
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      setWifeAadhaarDraft(
                        normalizeIdDigits(
                          e.clipboardData.getData("text"),
                          "full12"
                        )
                      );
                      clearFieldError("wife.aadhaar");
                    }}
                    aria-invalid={Boolean(fieldErrors["wife.aadhaar"])}
                    aria-describedby={
                      fieldErrors["wife.aadhaar"]
                        ? "wife-aadhaar-error"
                        : undefined
                    }
                    placeholder={
                      waitingForAadhaar ? "Loading..." : "12-digit number"
                    }
                    className={getInputClass(
                      Boolean(fieldErrors["wife.aadhaar"]),
                      "font-mono"
                    )}
                  />
                  {fieldErrors["wife.aadhaar"] && (
                    <p
                      id="wife-aadhaar-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--danger)]"
                    >
                      {fieldErrors["wife.aadhaar"]}
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                    <label
                      htmlFor="wife-voter-or-ref"
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {wifeIdType === "reference"
                        ? "Wife Reference No. (Form 6)"
                        : "Wife Voter ID / EPIC"}
                    </label>
                    <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWifeIdType("epic");
                          clearFieldError("wife.voterId");
                          clearFieldError("wife.referenceNo");
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                          wifeIdType === "epic"
                            ? "bg-[var(--accent)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Voter ID
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWifeIdType("reference");
                          clearFieldError("wife.voterId");
                          clearFieldError("wife.referenceNo");
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                          wifeIdType === "reference"
                            ? "bg-[var(--ref-accent)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Ref No.
                      </button>
                    </div>
                  </div>
                  <input
                    id="wife-voter-or-ref"
                    ref={(el) => {
                      inputRefs.current["wife.voterId"] = el;
                      inputRefs.current["wife.referenceNo"] = el;
                    }}
                    type="text"
                    maxLength={32}
                    value={wifeVoterOrRef}
                    onChange={(e) => {
                      setWifeVoterOrRef(e.target.value);
                      clearFieldError("wife.voterId");
                      clearFieldError("wife.referenceNo");
                    }}
                    aria-invalid={Boolean(voterOrRefError)}
                    aria-describedby={
                      voterOrRefError ? "wife-voter-ref-error" : undefined
                    }
                    placeholder={
                      wifeIdType === "reference"
                        ? "Form 6 reference number"
                        : "EPIC / Voter ID"
                    }
                    className={getInputClass(
                      Boolean(voterOrRefError),
                      "font-mono uppercase"
                    )}
                  />
                  {voterOrRefError && (
                    <p
                      id="wife-voter-ref-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--danger)]"
                    >
                      {voterOrRefError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="wife-mobile"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Wife Mobile Number
                  </label>
                  <input
                    id="wife-mobile"
                    ref={(el) => {
                      inputRefs.current["wife.mobile"] = el;
                    }}
                    type="tel"
                    inputMode="numeric"
                    value={wifeMobile}
                    onChange={(e) => {
                      setWifeMobile(sanitizeDigits(e.target.value, 10));
                      clearFieldError("wife.mobile");
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      setWifeMobile(
                        sanitizeDigits(e.clipboardData.getData("text"), 10)
                      );
                      clearFieldError("wife.mobile");
                    }}
                    aria-invalid={Boolean(fieldErrors["wife.mobile"])}
                    aria-describedby={
                      fieldErrors["wife.mobile"]
                        ? "wife-mobile-error"
                        : undefined
                    }
                    placeholder="10-digit mobile"
                    className={getInputClass(
                      Boolean(fieldErrors["wife.mobile"]),
                      "font-mono"
                    )}
                  />
                  {fieldErrors["wife.mobile"] && (
                    <p
                      id="wife-mobile-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--danger)]"
                    >
                      {fieldErrors["wife.mobile"]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="wife-part-no"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Wife Part Number
                  </label>
                  <input
                    id="wife-part-no"
                    ref={(el) => {
                      inputRefs.current["wife.partNo"] = el;
                    }}
                    type="text"
                    maxLength={30}
                    value={wifePartNo}
                    onChange={(e) => {
                      setWifePartNo(e.target.value);
                      clearFieldError("wife.partNo");
                    }}
                    placeholder="Part number"
                    className={getInputClass(
                      Boolean(fieldErrors["wife.partNo"]),
                      "font-mono"
                    )}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="wife-serial-no"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Wife Serial Number
                  </label>
                  <input
                    id="wife-serial-no"
                    ref={(el) => {
                      inputRefs.current["wife.serialNo"] = el;
                    }}
                    type="text"
                    maxLength={30}
                    value={wifeSerialNo}
                    onChange={(e) => {
                      setWifeSerialNo(e.target.value);
                      clearFieldError("wife.serialNo");
                    }}
                    placeholder="Serial number"
                    className={getInputClass(
                      Boolean(fieldErrors["wife.serialNo"]),
                      "font-mono"
                    )}
                  />
                </div>
              </div>
            </fieldset>

            <fieldset className="rounded-xl border border-[var(--bg-husband-border)] bg-[var(--bg-husband)] p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--husband-accent)]">
                Husband Information
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="husband-full-name"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Husband Full Name
                  </label>
                  <input
                    id="husband-full-name"
                    ref={(el) => {
                      inputRefs.current["husband.fullName"] = el;
                    }}
                    type="text"
                    value={husbandName}
                    onChange={(e) => {
                      setHusbandName(e.target.value);
                      clearFieldError("husband.fullName");
                    }}
                    placeholder="e.g., Rajesh Kumar"
                    className={getInputClass(
                      Boolean(fieldErrors["husband.fullName"])
                    )}
                  />
                </div>

                <div>
                  <label
                    htmlFor="husband-aadhaar"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Husband Aadhaar (Last 4 Digits)
                  </label>
                  <input
                    id="husband-aadhaar"
                    ref={(el) => {
                      inputRefs.current["husband.aadhaarLast4"] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    value={husbandAadhaar}
                    onChange={(e) => {
                      setHusbandAadhaar(
                        normalizeIdDigits(e.target.value, "last4")
                      );
                      clearFieldError("husband.aadhaarLast4");
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      setHusbandAadhaar(
                        normalizeIdDigits(
                          e.clipboardData.getData("text"),
                          "last4"
                        )
                      );
                      clearFieldError("husband.aadhaarLast4");
                    }}
                    aria-invalid={Boolean(fieldErrors["husband.aadhaarLast4"])}
                    aria-describedby={
                      fieldErrors["husband.aadhaarLast4"]
                        ? "husband-aadhaar-error"
                        : undefined
                    }
                    placeholder="Last 4 digits"
                    className={getInputClass(
                      Boolean(fieldErrors["husband.aadhaarLast4"]),
                      "font-mono"
                    )}
                  />
                  {fieldErrors["husband.aadhaarLast4"] && (
                    <p
                      id="husband-aadhaar-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--danger)]"
                    >
                      {fieldErrors["husband.aadhaarLast4"]}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="husband-voter-id"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Husband Voter ID / EPIC
                  </label>
                  <input
                    id="husband-voter-id"
                    ref={(el) => {
                      inputRefs.current["husband.voterId"] = el;
                    }}
                    type="text"
                    maxLength={24}
                    value={husbandVoterId}
                    onChange={(e) => {
                      setHusbandVoterId(e.target.value);
                      clearFieldError("husband.voterId");
                    }}
                    placeholder="EPIC / Voter ID"
                    className={getInputClass(
                      Boolean(fieldErrors["husband.voterId"]),
                      "font-mono uppercase"
                    )}
                  />
                </div>
              </div>
            </fieldset>

            {isOther && (
              <fieldset className="rounded-xl border border-[var(--bg-location-border)] bg-[var(--bg-location)] p-4">
                <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--location-accent)]">
                  Location Details
                </legend>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      District / Janpad
                    </label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="District"
                      className={getInputClass()}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Tehsil
                    </label>
                    <input
                      type="text"
                      value={tehsil}
                      onChange={(e) => setTehsil(e.target.value)}
                      placeholder="Tehsil"
                      className={getInputClass()}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Block
                    </label>
                    <input
                      type="text"
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                      placeholder="Block"
                      className={getInputClass()}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Gram Panchayat
                    </label>
                    <input
                      type="text"
                      value={gramPanchayat}
                      onChange={(e) => setGramPanchayat(e.target.value)}
                      placeholder="Gram Panchayat"
                      className={getInputClass()}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Village
                    </label>
                    <input
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      placeholder="Village"
                      className={getInputClass()}
                    />
                  </div>
                </div>
              </fieldset>
            )}

            <fieldset className="rounded-xl border border-emerald-500/30 bg-[var(--success-soft)] p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--success)]">
                Registration Status
              </legend>
              <div className="mt-2">
                <label
                  htmlFor="registration-ref-no"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Registration Reference No. (After Registration)
                </label>
                <input
                  id="registration-ref-no"
                  type="text"
                  maxLength={64}
                  value={registrationRefNo}
                  onChange={(e) => setRegistrationRefNo(e.target.value)}
                  placeholder="Paste reference number received after registration"
                  className={getInputClass(false, "font-mono uppercase")}
                />
              </div>
            </fieldset>

            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-red-300/40 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
              >
                {serverError}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[var(--border)] px-5 py-3.5 sm:px-6">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || waitingForAadhaar}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-[var(--shadow-xs)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isEditing ? "Save Changes" : "Save Record"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}