"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { AccessRestrictedView } from "./access-restricted-view";

interface AccessGateProps {
  children: React.ReactNode;
}

export function AccessGate({ children }: AccessGateProps) {
  const router = useRouter();
  const access = useQuery(api.access.getMyAccess);

  useEffect(() => {
    if (access && !access.authenticated) {
      router.replace("/sign-in");
    }
  }, [access, router]);

  if (access === undefined || !access.authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (!access.authorized) {
    return <AccessRestrictedView email={access.email} />;
  }

  return <>{children}</>;
}