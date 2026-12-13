"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  Disc3,
  ShieldCheck,
  ShieldAlert,
  Store,
  RotateCcw,
  X,
} from "lucide-react";
import { useSpinEat } from "@/lib/store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isVendor = pathname?.startsWith("/vendor");
  const { student, studentStats, trustTier, bookings, resetDemoData } =
    useSpinEat();
  const [trustOpen, setTrustOpen] = useState(false);

  const activeBookingsCount = bookings.filter(
    (b) => b.status === "active"
  ).length;

  const trustTone =
    trustTier === "trusted"
      ? "bg-trust-soft text-trust border-trust/20"
      : trustTier === "warning"
      ? "bg-warn-soft text-warn border-warn/25"
      : "bg-spin-soft text-spin border-spin/25";

  const TrustIcon = trustTier === "trusted" ? ShieldCheck : ShieldAlert;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-line">
        <div
          className={`mx-auto flex items-center justify-between gap-3 h-14 px-4 ${
            isVendor ? "max-w-[960px] sm:px-6" : "max-w-[480px]"
          }`}
        >
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin rounded-lg min-w-0"
          >
            <span
              className="w-7 h-7 rounded-full bg-spin text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Disc3 className="w-4 h-4" />
            </span>
            <span className="font-display font-extrabold text-[17px] tracking-tight text-ink">
              SpinEat
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted truncate">
              <span>Sunway</span>
              {student.verified && (
                <BadgeCheck
                  className="w-3.5 h-3.5 text-trust shrink-0"
                  aria-label={`Verified ${student.campus}`}
                />
              )}
            </span>
          </Link>

          {/* Desktop / Tablet Mode Switcher */}
          <nav
            aria-label="Workspace mode"
            className="hidden sm:flex items-center p-1 rounded-full bg-track border border-line/70"
          >
            <Link
              href="/"
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                !isVendor
                  ? "bg-surface text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              Student
            </Link>
            <Link
              href="/vendor"
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                isVendor
                  ? "bg-surface text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              <span>Vendor</span>
              {activeBookingsCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-spin text-white text-[10px] font-bold tabular-nums">
                  {activeBookingsCount}
                </span>
              )}
            </Link>
          </nav>

          {/* Live Trust Score Pill */}
          <button
            type="button"
            onClick={() => setTrustOpen((v) => !v)}
            aria-expanded={trustOpen}
            aria-label={`Trust Score ${student.trustScore} out of 100`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer shrink-0 ${trustTone}`}
          >
            <TrustIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="font-display font-bold tabular-nums text-[13px]">
              {student.trustScore}
            </span>
          </button>
        </div>
      </header>

      {/* Compact Trust Score Sheet */}
      {trustOpen && (
        <div className="fixed inset-0 z-40 flex items-start justify-center pt-16 px-4 bg-ink/25 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-label="Trust Score details"
            className="w-full max-w-[400px] rounded-2xl bg-surface border border-line p-5 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display font-bold text-lg text-ink">
                  Trust Score {student.trustScore}/100
                </p>
                <p className="text-xs text-muted mt-0.5 truncate">
                  {student.name} ({student.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrustOpen(false)}
                aria-label="Close Trust Score panel"
                className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-track cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-canvas border border-line px-2.5 py-2">
                <p className="text-[11px] text-muted">Saved</p>
                <p className="font-display font-bold text-sm text-ink tabular-nums">
                  RM {studentStats.totalSavedRm.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl bg-canvas border border-line px-2.5 py-2">
                <p className="text-[11px] text-muted">Spots</p>
                <p className="font-display font-bold text-sm text-ink tabular-nums">
                  {studentStats.uniqueSpotsVisited}
                </p>
              </div>
              <div className="rounded-xl bg-canvas border border-line px-2.5 py-2">
                <p className="text-[11px] text-muted">Streak</p>
                <p className="font-display font-bold text-sm text-trust tabular-nums">
                  {studentStats.onTimeStreak}
                </p>
              </div>
            </div>

            <div className="mt-3 p-3 rounded-xl bg-canvas border border-line text-xs text-muted leading-relaxed">
              {trustTier === "trusted" && (
                <span>
                  Full access unlocked: first spin starts at{" "}
                  <strong className="text-ink">20% off</strong>. On-time check-ins
                  keep your score at 100.
                </span>
              )}
              {trustTier === "warning" && (
                <span>
                  Warning tier (80–89): first spin is capped at{" "}
                  <strong className="text-ink">10% off</strong>. Show up on time
                  to earn +3 per check-in.
                </span>
              )}
              {trustTier === "cooldown" && (
                <span>
                  Cooldown active (below 80): spin access is paused due to
                  no-shows. Complete check-ins or reset demo data to recover.
                </span>
              )}
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-ink mb-2">
                Recent activity
              </p>
              <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {student.trustHistory.slice(0, 6).map((evt) => (
                  <li
                    key={evt.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-line/60 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="text-ink truncate">{evt.reason}</p>
                      {evt.vendorName && (
                        <p className="text-muted truncate">{evt.vendorName}</p>
                      )}
                    </div>
                    <span
                      className={`font-display font-bold tabular-nums shrink-0 ${
                        evt.delta > 0
                          ? "text-trust"
                          : evt.delta < 0
                          ? "text-spin"
                          : "text-muted"
                      }`}
                    >
                      {evt.delta > 0
                        ? `+${evt.delta}`
                        : evt.delta < 0
                        ? evt.delta
                        : "0"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 pt-3 border-t border-line flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-muted truncate">
                {student.verified && (
                  <BadgeCheck className="w-3.5 h-3.5 text-trust shrink-0" />
                )}
                <span className="truncate">{student.campus}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setTrustOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 w-full mx-auto pb-20 sm:pb-10 pt-4 ${
          isVendor ? "max-w-[960px] px-4 sm:px-6" : "max-w-[480px] px-4"
        }`}
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line"
      >
        <div className="max-w-[480px] mx-auto grid grid-cols-2 h-14">
          <Link
            href="/"
            className={`flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
              !isVendor ? "text-spin" : "text-muted"
            }`}
          >
            <Disc3 className="w-4 h-4" />
            <span>Student Spin</span>
          </Link>
          <Link
            href="/vendor"
            className={`flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
              isVendor ? "text-spin" : "text-muted"
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Vendor Portal</span>
            {activeBookingsCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-spin text-white text-[10px] font-bold tabular-nums">
                {activeBookingsCount}
              </span>
            )}
          </Link>
        </div>
      </nav>
    </div>
  );
}
