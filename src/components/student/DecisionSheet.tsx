"use client";

import React, { useEffect, useRef, useState } from "react";
import { Clock, MapPin, Navigation, Tag, Users, Utensils } from "lucide-react";
import type {
  DietaryTag,
  DiscountPercent,
  EtaMinutes,
  MealSlot,
  SpinSessionDTO,
  VendorDTO,
} from "@/lib/types";
import { MEAL_SLOT_OPTIONS } from "./ModeAndFiltersBar";

const DIETARY_LABELS: Record<DietaryTag, string> = {
  halal: "Halal",
  "pork-free": "Pork-free",
  vegetarian: "Vegetarian",
};

export interface DecisionSheetProps {
  vendor: VendorDTO;
  discountPercent: DiscountPercent;
  expiresAt: number;
  mealSlot: MealSlot;
  session: SpinSessionDTO;
  partySize: number;
  trustScore: number;
  submitting: boolean;
  error: string | null;
  onAccept: (etaMinutes: EtaMinutes) => void;
  onReject: () => void;
}

function getNextDiscountAfterReject(
  attemptsUsed: number,
  trustScore: number
): DiscountPercent | null {
  if (trustScore < 80 || attemptsUsed >= 3) return null;
  const ladder: DiscountPercent[] =
    trustScore < 90 ? [10, 5, 5] : [20, 10, 5];
  return ladder[attemptsUsed] ?? null;
}

export function DecisionSheet({
  vendor,
  discountPercent,
  expiresAt,
  mealSlot,
  session,
  partySize,
  trustScore,
  submitting,
  error,
  onAccept,
  onReject,
}: DecisionSheetProps) {
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [etaMinutes, setEtaMinutes] = useState<EtaMinutes>(30);
  const autoRejectedRef = useRef(false);

  useEffect(() => {
    autoRejectedRef.current = false;

    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff <= 0 && !autoRejectedRef.current) {
        autoRejectedRef.current = true;
        onReject();
      }
    };

    const immediate = window.setTimeout(updateRemaining, 0);
    const interval = window.setInterval(updateRemaining, 250);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [expiresAt, onReject]);

  const nextAfterReject = getNextDiscountAfterReject(
    session.attemptsUsed,
    trustScore
  );

  const savingsRm = vendor.signaturePriceRm * (discountPercent / 100);
  const discountedPrice = (vendor.signaturePriceRm - savingsRm).toFixed(2);
  const savingsLabel = savingsRm.toFixed(2);

  const slotLabel =
    MEAL_SLOT_OPTIONS.find((s) => s.id === mealSlot)?.label ?? "Lunch";

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / 60) * 100));
  const timerUrgent = secondsLeft <= 15;

  return (
    <div
      className="fixed inset-0 z-50 bg-ds-canvas-night text-ds-on-dark flex flex-col overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decision-sheet-title"
    >
      {/* Top Linear 60s Progress Bar */}
      <div className="h-1.5 w-full bg-ds-canvas-night-elevated shrink-0 sticky top-0 z-20">
        <div
          className={`h-full transition-all duration-300 ${
            timerUrgent ? "bg-danger" : "bg-ds-aloe-10"
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Full-Screen 50/50 Two-Track Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        {/* Left / Top Aloe Mint Band */}
        <div className="bg-ds-aloe-10 text-ds-ink px-6 sm:px-10 lg:px-14 py-8 sm:py-12 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-black/15">
          <div className="flex items-center justify-between gap-4 border-b border-black/15 pb-4">
            <span className="font-display font-light display-thin text-2xl sm:text-3xl tabular-nums">
              {discountPercent}% off locked
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-display font-light display-thin text-2xl tabular-nums ${
                timerUrgent ? "text-danger" : "text-ds-ink"
              }`}
            >
              <Clock className="w-5 h-5" />
              <span>{secondsLeft}s</span>
            </span>
          </div>

          <div className="space-y-4">
            <h2
              id="decision-sheet-title"
              className="font-display font-light display-thin text-4xl sm:text-5xl lg:text-6xl leading-[1.04]"
            >
              {vendor.name}
            </h2>
            <p className="text-sm sm:text-base text-ds-ink/75 max-w-[46ch] leading-relaxed">
              {vendor.vibeNote}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-black/15 pt-4 text-sm">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>
                {vendor.area} ({vendor.distanceKm.toFixed(1)} km)
              </span>
            </div>
            {vendor.campusLandmark && (
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 shrink-0" />
                <span>{vendor.campusLandmark}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right / Bottom Night Band */}
        <div className="bg-ds-canvas-night text-ds-on-dark px-6 sm:px-10 lg:px-14 py-8 sm:py-12 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            {/* Signature Dish & Exact RM Savings */}
            <div className="border-b border-ds-hairline-dark pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-ds-shade-40">
                  <Utensils className="w-3.5 h-3.5" />
                  <span>Signature dish</span>
                </div>
                <p className="font-display font-light display-thin text-2xl sm:text-3xl text-ds-on-dark">
                  {vendor.signatureDish}
                </p>
                {vendor.offerNote && (
                  <p className="flex items-center gap-1.5 text-xs text-ds-aloe-10 pt-1">
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    <span>{vendor.offerNote}</span>
                  </p>
                )}
              </div>

              <div className="sm:text-right shrink-0">
                <p className="text-xs font-medium text-ds-aloe-10 tabular-nums">
                  Save RM {savingsLabel}
                </p>
                <p className="font-display font-light display-thin text-3xl sm:text-4xl text-ds-on-dark tabular-nums leading-tight mt-0.5">
                  RM {discountedPrice}
                </p>
                <p className="text-xs text-ds-shade-40 tabular-nums">
                  instead of{" "}
                  <span className="line-through">
                    RM {vendor.signaturePriceRm.toFixed(2)}
                  </span>
                </p>
              </div>
            </div>

            {/* Dining Metadata Hairline Rows */}
            <div className="grid grid-cols-2 gap-4 border-b border-ds-hairline-dark pb-6 text-sm">
              <div>
                <p className="text-xs text-ds-shade-40">Party</p>
                <p className="font-normal text-ds-on-dark mt-1 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-ds-shade-40" />
                  <span>
                    {partySize === 1
                      ? "Solo table (1)"
                      : `Squad table (${partySize})`}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-ds-shade-40">Dietary</p>
                <p className="font-normal text-ds-on-dark mt-1">
                  {vendor.dietaryTags.length > 0
                    ? vendor.dietaryTags.map((t) => DIETARY_LABELS[t]).join(", ")
                    : "Standard menu"}
                </p>
              </div>
            </div>

            {/* Arrival ETA Dropdown */}
            <label className="block space-y-2">
              <span className="text-xs text-ds-shade-40 block">
                Estimated arrival time
              </span>
              <select
                aria-label="Arrival ETA"
                value={String(etaMinutes)}
                disabled={submitting}
                onChange={(e) =>
                  setEtaMinutes(Number(e.target.value) as EtaMinutes)
                }
                className="select-dark w-full"
              >
                <option value="15">Arrive in 15 min</option>
                <option value="30">Arrive in 30 min</option>
                <option value="45">Arrive in 45 min</option>
              </select>
            </label>

            {error && (
              <div className="px-4 py-2.5 border border-danger text-danger text-xs">
                {error}
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onAccept(etaMinutes)}
              className="w-full py-4 px-6 bg-ds-aloe-10 hover:bg-ds-pistachio-10 disabled:opacity-50 text-ds-ink font-medium text-base tracking-tight rounded-[2px] transition-colors cursor-pointer"
            >
              {submitting
                ? "Locking your table..."
                : `Book table (${discountPercent}% off)`}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={onReject}
              className="w-full py-3.5 px-6 bg-ds-canvas-night border border-ds-hairline-dark hover:border-ds-link-cool-1 disabled:opacity-50 text-ds-on-dark font-normal text-sm rounded-[2px] transition-colors cursor-pointer"
            >
              {nextAfterReject !== null
                ? `Pass (next spin ${nextAfterReject}% off)`
                : `Pass (close ${slotLabel} spins)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
