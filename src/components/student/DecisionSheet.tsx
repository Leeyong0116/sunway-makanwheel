"use client";

import React, { useEffect, useState } from "react";
import { Clock, MapPin, Navigation, Tag, Users, Utensils } from "lucide-react";
import {
  getDiscountForAttempt,
  MEAL_SLOTS,
  useSpinEat,
} from "@/lib/store";
import type { DietaryTag, DiscountPercent, EtaMinutes } from "@/lib/types";

const DIETARY_LABELS: Record<DietaryTag, string> = {
  halal: "Halal",
  "pork-free": "Pork-free",
  vegetarian: "Vegetarian",
};

const ETA_OPTIONS: { value: EtaMinutes; label: string }[] = [
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
  { value: 45, label: "45 min" },
];

export function DecisionSheet() {
  const {
    activeMealSlot,
    currentSession,
    vendors,
    student,
    filters,
    acceptCurrentSpin,
    rejectCurrentSpin,
  } = useSpinEat();

  const [secondsLeft, setSecondsLeft] = useState(60);
  const [etaMinutes, setEtaMinutes] = useState<EtaMinutes>(30);

  const vendor = currentSession.currentResultVendorId
    ? vendors.find((v) => v.id === currentSession.currentResultVendorId) ?? null
    : null;

  const expiresAt = currentSession.resultExpiresAt;

  useEffect(() => {
    if (!vendor || !expiresAt) return;

    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff <= 0) {
        rejectCurrentSpin();
      }
    };

    const immediate = window.setTimeout(updateRemaining, 0);
    const interval = window.setInterval(updateRemaining, 250);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [vendor, expiresAt, rejectCurrentSpin]);

  if (!vendor) return null;

  const quota = vendor.quotas[activeMealSlot];
  const attemptIdx = Math.max(0, currentSession.attemptsUsed - 1);
  const rawDiscount =
    getDiscountForAttempt(attemptIdx, student.trustScore) ?? 5;
  const effectiveDiscount = Math.min(
    rawDiscount,
    quota?.maxDiscount ?? 20
  ) as DiscountPercent;

  const nextAfterReject = getDiscountForAttempt(
    currentSession.attemptsUsed,
    student.trustScore
  );

  const savingsRm = vendor.signaturePriceRm * (effectiveDiscount / 100);
  const discountedPrice = (vendor.signaturePriceRm - savingsRm).toFixed(2);
  const savingsLabel = savingsRm.toFixed(2);

  const activeSlotMeta =
    MEAL_SLOTS.find((s) => s.id === activeMealSlot) ?? MEAL_SLOTS[1];

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / 60) * 100));
  const timerUrgent = secondsLeft <= 15;
  const timerWarn = secondsLeft > 15 && secondsLeft <= 25;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decision-sheet-title"
    >
      <div className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-line">
        {/* 60s Progress Bar */}
        <div className="h-1.5 w-full bg-track sticky top-0 z-10">
          <div
            className={`h-full transition-all duration-300 ${
              timerUrgent
                ? "bg-spin"
                : timerWarn
                ? "bg-warn"
                : "bg-ink"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Top Bar: Locked Discount + Countdown */}
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-spin-soft text-spin font-display font-extrabold text-sm tabular-nums">
              {effectiveDiscount}% off locked
            </span>

            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold tabular-nums ${
                timerUrgent
                  ? "bg-spin-soft text-spin border-spin/30"
                  : timerWarn
                  ? "bg-warn-soft text-warn border-warn/30"
                  : "bg-canvas text-ink border-line"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="font-display font-bold">{secondsLeft}s</span>
              <span className="font-normal text-muted">to decide</span>
            </div>
          </div>

          {/* Restaurant Identity & Campus Landmark */}
          <div className="space-y-2">
            <h2
              id="decision-sheet-title"
              className="font-display font-extrabold text-2xl text-ink tracking-tight leading-snug"
            >
              {vendor.name}
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1 text-ink font-medium">
                <MapPin className="w-3.5 h-3.5 text-muted" />
                {vendor.area}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-canvas border border-line tabular-nums">
                {vendor.distanceKm.toFixed(1)} km
              </span>
              {vendor.campusLandmark && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-canvas border border-line text-ink">
                  <Navigation className="w-3 h-3 text-muted" />
                  {vendor.campusLandmark}
                </span>
              )}
            </div>

            {vendor.dietaryTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {vendor.dietaryTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full bg-trust-soft text-trust border border-trust/20 text-xs font-semibold"
                  >
                    {DIETARY_LABELS[tag]}
                  </span>
                ))}
              </div>
            )}

            <p className="text-xs text-muted leading-relaxed pt-0.5">
              {vendor.vibeNote}
            </p>
          </div>

          {/* Signature Dish, Offer Note & Exact RM Savings */}
          <div className="rounded-2xl bg-canvas border border-line p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  <Utensils className="w-3.5 h-3.5 shrink-0" />
                  <span>Signature pick</span>
                </div>
                <p className="font-semibold text-sm text-ink mt-1">
                  {vendor.signatureDish}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-muted mt-1">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {filters.mode === "solo"
                      ? "Solo table for 1"
                      : `Squad table for ${filters.partySize}`}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-trust-soft text-trust text-[11px] font-semibold tabular-nums mb-1">
                  Save RM {savingsLabel}
                </span>
                <p className="font-display font-extrabold text-xl text-spin tabular-nums leading-tight">
                  RM {discountedPrice}
                </p>
                <p className="text-[11px] text-muted tabular-nums mt-0.5">
                  instead of{" "}
                  <span className="line-through">
                    RM {vendor.signaturePriceRm.toFixed(2)}
                  </span>
                </p>
              </div>
            </div>

            {vendor.offerNote && (
              <div className="pt-2.5 border-t border-line/70 flex items-center gap-1.5 text-xs text-ink">
                <Tag className="w-3.5 h-3.5 text-trust shrink-0" />
                <span>{vendor.offerNote}</span>
              </div>
            )}
          </div>

          {/* Compact ETA Selector */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-ink">
              Arriving in
            </span>
            <div
              role="radiogroup"
              aria-label="Estimated arrival time"
              className="inline-flex items-center p-0.5 rounded-full bg-track border border-line/80"
            >
              {ETA_OPTIONS.map((opt) => {
                const active = etaMinutes === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setEtaMinutes(opt.value)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? "bg-surface text-ink shadow-xs"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active-Voice Decision CTAs */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => acceptCurrentSpin(etaMinutes)}
              className="w-full py-3.5 px-5 rounded-2xl bg-spin hover:bg-spin-hover active:scale-[0.99] text-white font-display font-bold text-base transition-all cursor-pointer"
            >
              Book table ({effectiveDiscount}% off)
            </button>

            <button
              type="button"
              onClick={() => rejectCurrentSpin()}
              className="w-full py-3 px-5 rounded-2xl bg-surface border border-line hover:border-ink/40 text-ink font-semibold text-sm transition-colors cursor-pointer"
            >
              {nextAfterReject !== null
                ? `Pass (next spin ${nextAfterReject}% off)`
                : `Pass (close ${activeSlotMeta.shortLabel} spins)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
