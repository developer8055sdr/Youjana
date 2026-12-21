"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";

export default function RootRedirectPage() {
  const user = useQuery(api.auth.getCurrentUser);
  const router = useRouter();

  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      router.replace("/sign-in");
    } else {
      router.replace("/dashboard");
    }
  }, [user, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
      <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        <span>Opening FamilyDesk...</span>
      </div>
    </main>
  );
}