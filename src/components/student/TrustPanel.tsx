"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Check,
  ChevronRight,
  GraduationCap,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useSpinEat } from "@/lib/store";

interface TrustPanelProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const TIER_RULES = [
  {
    id: "trusted",
    range: "90–100",
    title: "Full 20% access",
    detail: "First spin starts at 20% off, then 10%, then 5%.",
  },
  {
    id: "warning",
    range: "80–89",
    title: "Capped at 10% off",
    detail: "First spin drops to 10% off. Earn +3 per verified check-in.",
  },
  {
    id: "cooldown",
    range: "Below 80",
    title: "7-day cooldown",
    detail:
      "Spins pause after repeated no-shows. Recover after cooldown or verified check-in.",
  },
] as const;

const CAMPUS_PRESETS = [
  {
    label: "Sunway",
    name: "Wei Lin",
    email: "weilin@imail.sunway.edu.my",
  },
  {
    label: "Monash",
    name: "Aisha",
    email: "aisha@student.monash.edu",
  },
  {
    label: "Taylor's",
    name: "Daniel",
    email: "daniel@sd.taylors.edu.my",
  },
  {
    label: "TOA",
    name: "Chloe",
    email: "chloe@student.toa.edu.my",
  },
] as const;

export function TrustPanel({ open, onOpen, onClose }: TrustPanelProps) {
  const {
    student,
    studentStats,
    trustTier,
    verifyStudentEmail,
    resetDemoData,
  } = useSpinEat();

  const [nameInput, setNameInput] = useState(student.name);
  const [emailInput, setEmailInput] = useState(student.email);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const scorePct = Math.max(0, Math.min(100, student.trustScore));

  const tierLabel =
    trustTier === "trusted"
      ? "Full 20% unlocked"
      : trustTier === "warning"
      ? "Capped at 10% off"
      : "7-day cooldown";

  const tierBadgeClass =
    trustTier === "trusted"
      ? "bg-trust-soft text-trust border-trust/25"
      : trustTier === "warning"
      ? "bg-warn-soft text-warn border-warn/25"
      : "bg-spin-soft text-spin border-spin/25";

  const barColor =
    trustTier === "trusted"
      ? "bg-trust"
      : trustTier === "warning"
      ? "bg-warn"
      : "bg-spin";

  const Icon = trustTier === "trusted" ? ShieldCheck : ShieldAlert;

  const handleOpen = () => {
    setNameInput(student.name);
    setEmailInput(student.email);
    setVerifyFeedback(null);
    setVerifyError(null);
    onOpen();
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setVerifyError("Enter a valid campus email address.");
      setVerifyFeedback(null);
      return;
    }
    if (!cleanEmail.includes(".edu")) {
      setVerifyError("Use a campus .edu.my or .edu email to unlock student perks.");
      setVerifyFeedback(null);
      return;
    }
    verifyStudentEmail(nameInput.trim() || "Sunway Student", cleanEmail);
    setVerifyError(null);
    setVerifyFeedback("Campus email verified");
  };

  return (
    <>
      {/* Compact Trigger Row on Student Page */}
      <button
        type="button"
        onClick={handleOpen}
        className="w-full rounded-2xl bg-surface border border-line px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-ink/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${tierBadgeClass}`}
          >
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm text-ink tabular-nums">
                Trust Score {student.trustScore}/100
              </span>
              <span
                className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${tierBadgeClass}`}
              >
                {tierLabel}
              </span>
            </div>
            <p className="text-xs text-muted truncate mt-0.5 flex items-center gap-1">
              {student.verified && (
                <BadgeCheck className="w-3.5 h-3.5 text-trust shrink-0" />
              )}
              <span className="truncate">{student.campus}</span>
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted shrink-0" />
      </button>

      {/* Slide-Up / Modal Trust Score & Campus Passport Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trust-panel-title"
        >
          <div className="w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-5 sm:p-6 space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="trust-panel-title"
                  className="font-display font-extrabold text-xl text-ink tracking-tight"
                >
                  Trust Score & Passport
                </h2>
                <p className="text-xs text-muted mt-0.5 flex items-center gap-1">
                  {student.verified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-trust shrink-0" />
                  )}
                  <span>
                    {student.name} ({student.campus})
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Trust Score drawer"
                className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-track transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Score Readout & Meter */}
            <div className="rounded-2xl bg-canvas border border-line p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <span className="font-display font-extrabold text-4xl text-ink tabular-nums">
                    {student.trustScore}
                  </span>
                  <span className="text-sm font-semibold text-muted tabular-nums">
                    / 100
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${tierBadgeClass}`}
                >
                  {tierLabel}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-track overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${scorePct}%` }}
                />
              </div>

              <p className="text-xs text-muted leading-relaxed">
                {trustTier === "trusted" &&
                  "Your attendance is spotless. You unlock 20% off on your first spin every meal slot."}
                {trustTier === "warning" &&
                  "Your first spin is capped at 10% off. Show up on time at any Sunway partner to earn +3 per check-in."}
                {trustTier === "cooldown" &&
                  "Spin access is paused for 7 days because your score dropped below 80. Recovery path: wait out the cooldown to reset to 80, or reset demo data below to test again."}
              </p>

              {/* Passport Summary */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line/70">
                <div className="rounded-xl bg-surface border border-line px-2.5 py-2">
                  <p className="text-[11px] text-muted">Total saved</p>
                  <p className="font-display font-bold text-sm text-trust tabular-nums mt-0.5">
                    RM {studentStats.totalSavedRm.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface border border-line px-2.5 py-2">
                  <p className="text-[11px] text-muted">Spots visited</p>
                  <p className="font-display font-bold text-sm text-ink tabular-nums mt-0.5">
                    {studentStats.uniqueSpotsVisited}
                  </p>
                </div>
                <div className="rounded-xl bg-surface border border-line px-2.5 py-2">
                  <p className="text-[11px] text-muted">On-time streak</p>
                  <p className="font-display font-bold text-sm text-ink tabular-nums mt-0.5">
                    {studentStats.onTimeStreak}
                  </p>
                </div>
              </div>
            </div>

            {/* Inline Campus .edu.my Verification */}
            <form
              onSubmit={handleVerifySubmit}
              className="rounded-2xl bg-canvas border border-line p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-ink" />
                  <p className="text-xs font-semibold text-ink">
                    Campus .edu.my verification
                  </p>
                </div>
                {student.verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-trust-soft text-trust text-[11px] font-semibold">
                    <BadgeCheck className="w-3 h-3" />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              {/* 1-Tap Quick-Fill Campus Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {CAMPUS_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setNameInput(preset.name);
                      setEmailInput(preset.email);
                      setVerifyError(null);
                      setVerifyFeedback(null);
                    }}
                    className="px-2.5 py-1 rounded-full bg-surface border border-line hover:border-ink/40 text-xs font-medium text-ink transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your name"
                  aria-label="Student name"
                  className="w-full rounded-xl bg-surface border border-line px-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-ink"
                />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@imail.sunway.edu.my"
                  aria-label="Campus email"
                  className="w-full rounded-xl bg-surface border border-line px-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-ink"
                />
              </div>

              {verifyError && (
                <p className="text-xs text-spin font-medium">{verifyError}</p>
              )}
              {verifyFeedback && (
                <p className="text-xs text-trust font-semibold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {verifyFeedback} ({student.campus})
                  </span>
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-ink text-white text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Verify campus email
              </button>
            </form>

            {/* Status Tiers */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">How tiers work</p>
              <div className="space-y-1.5">
                {TIER_RULES.map((tier) => {
                  const isCurrent = tier.id === trustTier;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-xl px-3.5 py-2.5 border text-xs ${
                        isCurrent
                          ? "bg-surface border-ink text-ink"
                          : "bg-canvas border-line text-muted"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {tier.title}
                        </span>
                        <span className="font-display font-bold tabular-nums">
                          {tier.range}
                        </span>
                      </div>
                      <p className="mt-0.5 leading-relaxed">{tier.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent TrustEvent Log */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">
                Recent Trust activity
              </p>
              {student.trustHistory.length === 0 ? (
                <p className="text-xs text-muted">
                  No trust events recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-line/70 rounded-2xl border border-line bg-surface overflow-hidden">
                  {student.trustHistory.slice(0, 8).map((evt) => (
                    <li
                      key={evt.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">
                          {evt.reason}
                        </p>
                        {evt.vendorName && (
                          <p className="text-muted truncate mt-0.5">
                            {evt.vendorName}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-display font-bold tabular-nums ${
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
                        <p className="text-[11px] text-muted tabular-nums">
                          Score {evt.resultingScore}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
              <span className="text-xs text-muted">{student.email}</span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset demo data</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
