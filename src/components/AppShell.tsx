"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Disc3, Home, LogOut, Moon, Sun } from "lucide-react";

type SessionRole = "STUDENT" | "VENDOR" | "ADMIN";
type ThemeMode = "light" | "dark";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
  campus?: string | null;
  verified?: boolean;
  trustScore?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");

  // Sync theme state with DOM dataset after hydration (microtask avoids lint warning)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const current =
        document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      setTheme(current);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("spineat-theme", next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent("spineat-theme-change", { detail: next })
    );
  };

  const handleHomeClick = () => {
    window.dispatchEvent(new CustomEvent("spineat-home-reset"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!res.ok) {
        setUser(null);
        setAuthLoaded(true);
        return;
      }
      const data = await res.json();
      const resolved = (data?.user ?? (data?.id ? data : null)) as AuthUser | null;
      setUser(resolved);
    } catch {
      setUser(null);
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!active) return;
        if (!res.ok) {
          setUser(null);
          setAuthLoaded(true);
          return;
        }
        const data = await res.json();
        if (!active) return;
        const resolved = (data?.user ?? (data?.id ? data : null)) as AuthUser | null;
        setUser(resolved);
      } catch {
        if (!active) return;
        setUser(null);
      } finally {
        if (active) setAuthLoaded(true);
      }
    };

    void load();

    const onAuthChange = () => {
      void fetchMe();
    };
    window.addEventListener("spineat-auth-change", onAuthChange);
    return () => {
      active = false;
      window.removeEventListener("spineat-auth-change", onAuthChange);
    };
  }, [pathname, fetchMe]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setUser(null);
      setLoggingOut(false);
      window.dispatchEvent(new Event("spineat-auth-change"));
      router.push("/login");
      router.refresh();
    }
  };

  const trustScore = typeof user?.trustScore === "number" ? user.trustScore : 100;
  const trustClass =
    trustScore >= 90
      ? "text-ok"
      : trustScore >= 80
      ? "text-fg"
      : "text-danger";

  const navLinkClass = (href: string) => {
    const active =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname?.startsWith(`${href}/`);
    return `text-xs sm:text-sm font-normal whitespace-nowrap transition-colors ${
      active ? "text-accent font-medium" : "text-fg-muted hover:text-fg"
    }`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-page text-fg">
      <header className="sticky top-0 z-40 w-full h-13 bg-page/85 backdrop-blur-md border-b border-hairline">
        <div className="w-full h-full px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Always-clickable Brand -> Home */}
          <Link
            href="/"
            onClick={handleHomeClick}
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent shrink-0"
          >
            <span
              className="w-6 h-6 bg-accent text-white flex items-center justify-center shrink-0 rounded-[4px]"
              aria-hidden="true"
            >
              <Disc3 className="w-3.5 h-3.5" />
            </span>
            <span className="font-display font-semibold text-sm sm:text-base tracking-tight text-fg whitespace-nowrap">
              SpinEat
            </span>
            <span className="text-xs text-fg-muted hidden md:inline">
              Sunway
            </span>
          </Link>

          {/* Always-clickable Home + Strict Role-Aware Navigation + Theme Toggle */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2.5 sm:gap-5 min-w-0"
          >
            <Link
              href="/"
              onClick={handleHomeClick}
              className={`inline-flex items-center gap-1 ${navLinkClass("/")}`}
            >
              <Home className="w-3.5 h-3.5 sm:hidden shrink-0" />
              <span>Home</span>
            </Link>

            {!authLoaded ? null : !user ? (
              <>
                <Link href="/login" className={navLinkClass("/login")}>
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="px-2.5 sm:px-3.5 py-1.5 bg-accent text-white text-xs font-medium tracking-tight rounded-[4px] hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  <span className="sm:hidden">Join</span>
                  <span className="hidden sm:inline">Create account</span>
                </Link>
              </>
            ) : user.role === "STUDENT" ? (
              <>
                <span
                  className="text-xs text-fg-muted border-l border-hairline pl-2.5 sm:pl-4 flex items-center gap-1 whitespace-nowrap"
                  aria-label={`Trust Score ${trustScore} out of 100`}
                >
                  <span className="hidden xs:inline">Trust</span>
                  <span
                    className={`font-display font-semibold text-xs sm:text-sm tabular-nums ${trustClass}`}
                  >
                    {trustScore}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-fg-muted hover:text-fg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : user.role === "VENDOR" ? (
              <>
                <Link href="/vendor" className={navLinkClass("/vendor")}>
                  Vendor
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-fg-muted hover:text-fg border-l border-hairline pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link href="/admin" className={navLinkClass("/admin")}>
                  Admin
                </Link>
                <Link href="/vendor" className={navLinkClass("/vendor")}>
                  Vendor
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-fg-muted hover:text-fg border-l border-hairline pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            )}

            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "light"
                  ? "Switch to dark mode"
                  : "Switch to light mode"
              }
              title={
                theme === "light"
                  ? "Switch to dark mode"
                  : "Switch to light mode"
              }
              className="inline-flex items-center justify-center w-8 h-8 border border-hairline rounded-[4px] text-fg-muted hover:text-fg hover:border-fg-muted transition-colors cursor-pointer shrink-0"
            >
              {theme === "light" ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Full-bleed edge-to-edge main container */}
      <main className="flex-1 w-full">{children}</main>
    </div>
  );
}
