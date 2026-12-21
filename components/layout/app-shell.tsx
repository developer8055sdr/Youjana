"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  Cloud,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
}

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": {
    title: "Dashboard",
    subtitle: "Personal & Community Record Management",
  },
  "/my-villagers": {
    title: "My Villagers",
    subtitle: "Own-village family records",
  },
  "/other-villagers": {
    title: "Other Villagers",
    subtitle: "External-village records with location details",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Theme, cloud storage overview, and data management",
  },
};

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const user = useQuery(api.auth.getCurrentUser);
  const stats = useQuery(api.villagers.getDashboardStats);
  const prefs = useQuery(api.preferences.get);
  const updatePrefs = useMutation(api.preferences.update);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const theme = prefs?.theme ?? "light";
  const sidebarCollapsed = prefs?.sidebarCollapsed ?? false;

  // Apply Convex-stored theme to <html data-theme="..."> (no LocalStorage)
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Redirect unauthenticated users to /sign-in
  useEffect(() => {
    if (user === null) {
      router.replace("/sign-in");
    }
  }, [user, router]);

  const handleToggleDesktopSidebar = async () => {
    try {
      await updatePrefs({ sidebarCollapsed: !sidebarCollapsed });
    } catch {
      toast.error("Could not save sidebar preference");
    }
  };

  const handleToggleTheme = async () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    try {
      await updatePrefs({ theme: nextTheme });
    } catch {
      toast.error("Could not update theme");
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      toast.success("Signed out");
      router.replace("/sign-in");
    } catch {
      toast.error("Failed to sign out");
      setSigningOut(false);
    }
  };

  const handlePrimaryAdd = () => {
    const target =
      pathname === "/other-villagers"
        ? "/other-villagers?add=1"
        : "/my-villagers?add=1";
    router.push(target);
  };

  if (user === undefined || user === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
          <span>Loading FamilyDesk...</span>
        </div>
      </div>
    );
  }

  const meta = ROUTE_META[pathname] ?? ROUTE_META["/dashboard"];

  const navItems = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      href: "/my-villagers",
      label: "My Villagers",
      icon: Users,
      badge: stats?.myVillagers ?? 0,
    },
    {
      href: "/other-villagers",
      label: "Other Villagers",
      icon: MapPin,
      badge: stats?.otherVillagers ?? 0,
    },
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
      badge: null,
    },
  ];

  return (
    <div className="relative flex min-h-screen w-full bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-[var(--backdrop)] lg:hidden"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        aria-label="Primary Navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] transition-transform duration-200 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          sidebarCollapsed ? "lg:-translate-x-full" : "lg:translate-x-0"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-xs font-bold tracking-wider text-white">
              FD
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[15px] font-bold leading-tight text-[var(--text-primary)]">
                FamilyDesk
              </span>
              <span className="truncate text-[11px] leading-tight text-[var(--text-muted)]">
                Cloud Records
              </span>
            </div>
          </Link>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Desktop Collapse Button */}
          <button
            type="button"
            onClick={handleToggleDesktopSidebar}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:inline-flex"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge !== null && (
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-semibold",
                      active
                        ? "bg-[var(--accent)] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer: Cloud Status + User Info */}
        <div className="border-t border-[var(--border)] p-3">
          <div className="mb-3 flex items-center gap-2 px-1 text-xs text-[var(--text-muted)]">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--success)]" />
            <Cloud className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Convex Cloud Synced</span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] p-2">
            <div className="flex min-w-0 items-center gap-2">
              {user.image ? (
                <Image
                  src={user.image}
                  alt={user.name || "User"}
                  width={30}
                  height={30}
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-bold text-white">
                  {(user.name || user.email || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {user.name || "User"}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] disabled:opacity-50"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-[margin] duration-200 ease-out",
          sidebarCollapsed ? "lg:ml-0" : "lg:ml-[248px]"
        )}
      >
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop Expand Button (only when collapsed) */}
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={handleToggleDesktopSidebar}
                aria-label="Open sidebar"
                title="Open sidebar"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:inline-flex"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-[var(--text-primary)]">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-[var(--text-muted)] sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePrimaryAdd}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-sm font-semibold text-white shadow-[var(--shadow-xs)] transition hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1160px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}