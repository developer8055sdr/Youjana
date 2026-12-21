import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Toaster } from "sonner";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { getToken } from "@/lib/auth-server";
import "./globals.css";

export const metadata: Metadata = {
  title: "FamilyDesk — Record Management",
  description: "Personal & Community Record Management powered by Convex",
};

async function AuthProvider({ children }: { children: ReactNode }) {
  const initialToken = await getToken();
  return (
    <ConvexClientProvider initialToken={initialToken}>
      {children}
    </ConvexClientProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light">
      <body className="min-h-screen antialiased">
        <Suspense fallback={null}>
          <AuthProvider>{children}</AuthProvider>
        </Suspense>
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}