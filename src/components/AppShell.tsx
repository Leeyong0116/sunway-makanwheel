"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Disc3, LogOut } from "lucide-react";

type SessionRole = "STUDENT" | "VENDOR" | "ADMIN";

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

  const isAuthPage = pathname === "/login" || pathname === "/register";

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

  if (isAuthPage) {
    return <div className="min-h-screen bg-void text-paper">{children}</div>;
  }

  const trustScore = typeof user?.trustScore === "number" ? user.trustScore : 100;
  const trustClass =
    trustScore >= 90
      ? "text-lime"
      : trustScore >= 80
      ? "text-paper"
      : "text-danger";

  const navLinkClass = (href: string) => {
    const active =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname?.startsWith(`${href}/`);
    return `text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
      active ? "text-lime" : "text-muted hover:text-paper"
    }`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-void text-paper">
      <header className="sticky top-0 z-40 w-full h-14 bg-void border-b border-white/10">
        <div className="w-full h-full px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Brand */}
          <Link
            href={
              user?.role === "ADMIN"
                ? "/admin"
                : user?.role === "VENDOR"
                ? "/vendor"
                : "/"
            }
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-lime shrink-0"
          >
            <span
              className="w-6 h-6 bg-lime text-void flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Disc3 className="w-4 h-4" />
            </span>
            <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-paper whitespace-nowrap">
              SpinEat
            </span>
            <span className="text-xs text-muted hidden sm:inline">Sunway</span>
          </Link>

          {/* Strict Role-Aware Navigation */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2.5 sm:gap-6 min-w-0"
          >
            {!authLoaded ? (
              <span className="text-xs text-muted">Loading</span>
            ) : !user ? (
              <>
                <Link href="/login" className={navLinkClass("/login")}>
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="px-3 py-1.5 bg-lime text-void text-xs font-bold tracking-tight rounded-[2px] hover:bg-lime-hover transition-colors whitespace-nowrap"
                >
                  Create account
                </Link>
              </>
            ) : user.role === "STUDENT" ? (
              <>
                <Link href="/" className={navLinkClass("/")}>
                  Spin
                </Link>
                <span
                  className="text-xs text-muted border-l border-white/10 pl-2.5 sm:pl-4 flex items-center gap-1.5 whitespace-nowrap"
                  aria-label={`Trust Score ${trustScore} out of 100`}
                >
                  <span>Trust</span>
                  <span
                    className={`font-display font-bold text-sm tabular-nums ${trustClass}`}
                  >
                    {trustScore}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-paper transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : user.role === "VENDOR" ? (
              <>
                <Link href="/vendor" className={navLinkClass("/vendor")}>
                  Vendor Portal
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-paper border-l border-white/10 pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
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
                <Link href="/" className={navLinkClass("/")}>
                  Student
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-paper border-l border-white/10 pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Full-bleed edge-to-edge main container */}
      <main className="flex-1 w-full">{children}</main>
    </div>
  );
}
