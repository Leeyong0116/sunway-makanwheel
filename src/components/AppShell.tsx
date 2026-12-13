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
    return (
      <div className="min-h-screen bg-ds-canvas-night text-ds-on-dark">
        {children}
      </div>
    );
  }

  const trustScore = typeof user?.trustScore === "number" ? user.trustScore : 100;
  const trustClass =
    trustScore >= 90
      ? "text-ds-aloe-10"
      : trustScore >= 80
      ? "text-ds-on-dark"
      : "text-danger";

  const navLinkClass = (href: string) => {
    const active =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname?.startsWith(`${href}/`);
    return `text-xs sm:text-sm font-normal whitespace-nowrap transition-colors ${
      active
        ? "text-ds-aloe-10"
        : "text-ds-link-cool-1 hover:text-ds-on-dark"
    }`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-ds-canvas-night text-ds-on-dark">
      <header className="sticky top-0 z-40 w-full h-14 bg-ds-canvas-night border-b border-ds-hairline-dark">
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
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-ds-aloe-10 shrink-0"
          >
            <span
              className="w-6 h-6 bg-ds-aloe-10 text-ds-primary flex items-center justify-center shrink-0 rounded-[2px]"
              aria-hidden="true"
            >
              <Disc3 className="w-3.5 h-3.5" />
            </span>
            <span className="font-display font-medium text-sm sm:text-base tracking-tight text-ds-on-dark whitespace-nowrap">
              SpinEat
            </span>
            <span className="text-xs text-ds-link-cool-1 hidden sm:inline">
              Sunway
            </span>
          </Link>

          {/* Strict Role-Aware Navigation */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2.5 sm:gap-6 min-w-0"
          >
            {!authLoaded ? (
              <span className="text-xs text-ds-shade-40">Loading</span>
            ) : !user ? (
              <>
                <Link href="/login" className={navLinkClass("/login")}>
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="px-3.5 py-1.5 bg-ds-aloe-10 text-ds-primary text-xs font-medium tracking-tight rounded-[2px] hover:bg-ds-pistachio-10 transition-colors whitespace-nowrap"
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
                  className="text-xs text-ds-shade-40 border-l border-ds-hairline-dark pl-2.5 sm:pl-4 flex items-center gap-1.5 whitespace-nowrap"
                  aria-label={`Trust Score ${trustScore} out of 100`}
                >
                  <span>Trust</span>
                  <span
                    className={`font-display font-medium text-sm tabular-nums ${trustClass}`}
                  >
                    {trustScore}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-ds-link-cool-1 hover:text-ds-on-dark transition-colors cursor-pointer disabled:opacity-50 shrink-0"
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
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-ds-link-cool-1 hover:text-ds-on-dark border-l border-ds-hairline-dark pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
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
                  className="inline-flex items-center gap-1.5 text-xs font-normal text-ds-link-cool-1 hover:text-ds-on-dark border-l border-ds-hairline-dark pl-2.5 sm:pl-4 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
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
