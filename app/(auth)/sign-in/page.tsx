"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import {
  CheckCircle2,
  Cloud,
  FileJson,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

type SocialProvider = "google" | "github";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0 fill-current"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export default function SignInPage() {
  const router = useRouter();
  const user = useQuery(api.auth.getCurrentUser);
  const [signingInProvider, setSigningInProvider] =
    useState<SocialProvider | null>(null);

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const handleSocialSignIn = async (provider: SocialProvider) => {
    if (signingInProvider) return;
    setSigningInProvider(provider);
    try {
      const res = await authClient.signIn.social({
        provider,
        callbackURL: "/dashboard",
      });
      if (res?.error) {
        throw new Error(res.error.message || "Sign-in failed");
      }
    } catch {
      const label = provider === "google" ? "Google" : "GitHub";
      toast.error(`Could not start ${label} sign-in. Please try again.`);
      setSigningInProvider(null);
    }
  };

  if (user === undefined || user !== null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
          <span>Loading FamilyDesk...</span>
        </div>
      </main>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Subtle Ambient Background Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] overflow-hidden"
      >
        <div className="mx-auto h-full max-w-6xl bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.12),_transparent_68%)]" />
      </div>

      {/* Minimal Top Navigation */}
      <header className="relative z-10 border-b border-[var(--border)] bg-[var(--bg-surface)]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-xs font-extrabold tracking-wider text-white shadow-[var(--shadow-xs)]">
              FD
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-bold leading-tight text-[var(--text-primary)]">
                FamilyDesk
              </span>
              <span className="text-[11px] leading-tight text-[var(--text-muted)]">
                Private Cloud Records
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              document
                .getElementById("sign-in-card")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-[var(--shadow-xs)] transition hover:bg-[var(--accent-hover)]"
          >
            <span>Sign In</span>
          </button>
        </div>
      </header>

      {/* Main Hero Section */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Value Proposition + Sign-In Card */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent)] shadow-[var(--shadow-xs)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Built for Fast, Private Village &amp; Family Records</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
              Organize every family record with{" "}
              <span className="text-[var(--accent)]">clarity and privacy</span>.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              FamilyDesk replaces scattered notebooks and spreadsheets with a
              clean, cloud-synced workspace. Track{" "}
              <strong className="font-semibold text-[var(--text-primary)]">
                My Villagers
              </strong>{" "}
              and{" "}
              <strong className="font-semibold text-[var(--text-primary)]">
                Other Villagers
              </strong>
              , manage Voter IDs &amp; Form 6 references, and search thousands
              of records in milliseconds.
            </p>

            {/* Primary Sign-In Action Card */}
            <div
              id="sign-in-card"
              className="max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-md)]"
            >
              <div className="mb-3.5">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Access your private workspace
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Sign in with Google or GitHub to sync your records securely
                  across all your devices.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={signingInProvider !== null}
                  onClick={() => handleSocialSignIn("google")}
                  className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {signingInProvider === "google" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                      <span>Connecting to Google...</span>
                    </>
                  ) : (
                    <>
                      <GoogleIcon />
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={signingInProvider !== null}
                  onClick={() => handleSocialSignIn("github")}
                  className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {signingInProvider === "github" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                      <span>Connecting to GitHub...</span>
                    </>
                  ) : (
                    <>
                      <GitHubIcon />
                      <span>Continue with GitHub</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border)] pt-3.5 text-[11px] font-medium text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[var(--success)]" />
                  Private per account
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Convex cloud synced
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--location-accent)]" />
                  Protected ID masking
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Live-Style Product Preview */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-lg)] sm:p-5">
              {/* Mock Window Bar */}
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 text-xs font-semibold text-[var(--text-muted)]">
                    FamilyDesk Workspace
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                  Cloud Synced
                </span>
              </div>

              {/* Mini Stat Strip */}
              <div className="mb-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Total Records
                  </span>
                  <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                    1,248
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Completed
                  </span>
                  <div className="mt-0.5 text-lg font-bold text-[var(--success)]">
                    984
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Pending
                  </span>
                  <div className="mt-0.5 text-lg font-bold text-[var(--warning)]">
                    264
                  </div>
                </div>
              </div>

              {/* Sample Record Card Preview */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-3.5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--success)] text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      Sunita Devi &amp; Rajesh Kumar
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                      Paid
                    </span>
                    <span className="rounded-full bg-[var(--ref-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ref-accent)]">
                      Ref No.
                    </span>
                    <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                      Done
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--bg-wife-border)] bg-[var(--bg-wife)] p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wife-accent)]">
                      Wife Details
                    </span>
                    <div className="mt-1.5 space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          ID Status
                        </span>
                        <span className="font-medium text-[var(--text-primary)]">
                          Masked &amp; Protected
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          Part / Serial
                        </span>
                        <span className="font-mono font-medium text-[var(--text-primary)]">
                          P-42 / S-118
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[var(--bg-husband-border)] bg-[var(--bg-husband)] p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--husband-accent)]">
                      Husband Details
                    </span>
                    <div className="mt-1.5 space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">Name</span>
                        <span className="font-medium text-[var(--text-primary)]">
                          Rajesh Kumar
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          Voter EPIC
                        </span>
                        <span className="font-mono font-medium text-[var(--text-primary)]">
                          UP/14/092/418
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 rounded-lg border border-[var(--bg-location-border)] bg-[var(--bg-location)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
                  <span className="font-bold text-[var(--location-accent)]">
                    Location:
                  </span>{" "}
                  Rampur · Gram Panchayat · Sadar Block · District
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Why FamilyDesk Section */}
        <section className="mt-20 border-t border-[var(--border)] pt-14">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Everything you need to manage records without friction
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Designed for speed, zero mandatory-field friction, and reliable
              long-term record keeping.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Two Clean Collections
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Keep own-village families in My Villagers and external families
                with full District, Tehsil, Block, and Panchayat details in
                Other Villagers.
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Instant Search &amp; Filters
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Find any record by name, Voter ID, Form 6 Reference No., mobile,
                part/serial number, or village—plus filter by Pending,
                Completed, Paid, Unpaid, or Disabled.
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ref-soft)] text-[var(--ref-accent)]">
                <Maximize2 className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Focus View &amp; Quick Copy
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Open any record in full-screen Focus View with one-click copy
                for every field and on-demand reveal for masked sensitive IDs.
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--warning-soft)] text-[var(--warning)]">
                <FileJson className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Portable JSON Backups
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Export your records anytime and import backups with smart
                duplicate handling—skip duplicates, update matching, or add all.
              </p>
            </article>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[var(--text-muted)] sm:px-6">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--accent)]" />
            <span className="font-semibold text-[var(--text-secondary)]">
              FamilyDesk
            </span>
          </div>
          <span>Private, account-isolated cloud record management.</span>
        </div>
      </footer>
    </div>
  );
}