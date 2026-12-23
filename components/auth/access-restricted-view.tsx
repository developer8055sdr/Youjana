"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, Phone, ShieldAlert } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const ADMIN_CONTACT_PHONE = (
  process.env.NEXT_PUBLIC_ADMIN_CONTACT_PHONE ?? ""
).trim();

interface AccessRestrictedViewProps {
  email: string | null;
}

export function AccessRestrictedView({ email }: AccessRestrictedViewProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.replace("/sign-in");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-md)] sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
          <ShieldAlert className="h-6 w-6" />
        </div>

        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          Access Restricted
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Your Google account is not currently authorized to access this
          application.
        </p>

        {email && (
          <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Signed in as
            </span>
            <span className="mt-0.5 block break-all font-mono text-sm font-semibold text-[var(--text-primary)]">
              {email}
            </span>
          </div>
        )}

        <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
          Please contact the administrator to request access. To get started,
          connect with the administrator to add your email address to the
          approved access list.
        </p>

        {ADMIN_CONTACT_PHONE && (
          <a
            href={`tel:${ADMIN_CONTACT_PHONE.replace(/\s+/g, "")}`}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <Phone className="h-4 w-4 text-[var(--accent)]" />
            <span>Contact Administrator: {ADMIN_CONTACT_PHONE}</span>
          </a>
        )}

        <button
          type="button"
          disabled={signingOut}
          onClick={handleSignOut}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </main>
  );
}