"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { MEAL_SLOTS, useSpinEat } from "@/lib/store";
import type { DiscountPercent, Vendor } from "@/lib/types";

interface SpinWheelProps {
  onOpenTrust: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    cx,
    cy,
    "L",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ");
}

function shortVendorName(name: string): string {
  const clean = name
    .replace(/^Restoran\s+/i, "")
    .replace(/^Kedai\s+/i, "")
    .trim();
  if (clean.length <= 13) return clean;
  return `${clean.slice(0, 12).trim()}…`;
}

function playWheelTick(ctx: AudioContext, progress: number) {
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    // Subtle pitch drop as the wheel slows down
    const freq = 860 - progress * 240;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.024);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  } catch {
    // Ignore audio context errors on restricted devices
  }
}

function playLandingChime(ctx: AudioContext) {
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 783.99]; // Warm C5 -> G5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore audio context errors
  }
}

export function SpinWheel({ onOpenTrust }: SpinWheelProps) {
  const {
    activeMealSlot,
    currentSession,
    eligibleVendors,
    nextDiscount,
    trustTier,
    student,
    filters,
    updateFilters,
    recordSpinResult,
    resetSlotSession,
  } = useSpinEat();

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinDurationMs, setSpinDurationMs] = useState(3300);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const timerRef = useRef<number | null>(null);
  const tickTimersRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      tickTimersRef.current.forEach((id) => window.clearTimeout(id));
      tickTimersRef.current = [];
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const activeSlotMeta =
    MEAL_SLOTS.find((s) => s.id === activeMealSlot) ?? MEAL_SLOTS[1];

  const discountLadder: DiscountPercent[] =
    trustTier === "warning" ? [10, 5, 5] : [20, 10, 5];

  const isCooldown = trustTier === "cooldown";
  const isSlotLocked =
    currentSession.lockedOut && !currentSession.activeBookingId;
  const hasPendingResult = Boolean(currentSession.currentResultVendorId);
  const isEmpty = !isCooldown && !isSlotLocked && eligibleVendors.length === 0;

  // Build up to 10 crisp wheel wedges from eligible vendors
  const wheelWedges: { key: string; vendor: Vendor; label: string }[] =
    useMemo(() => {
      if (eligibleVendors.length === 0) return [];
      const capped = eligibleVendors.slice(0, 10);
      if (capped.length === 1) {
        const only = capped[0];
        return [0, 1, 2, 3].map((idx) => ({
          key: `${only.id}-${idx}`,
          vendor: only,
          label: shortVendorName(only.name),
        }));
      }
      if (capped.length === 2) {
        return [0, 1, 2, 3].map((idx) => {
          const v = capped[idx % 2];
          return {
            key: `${v.id}-${idx}`,
            vendor: v,
            label: shortVendorName(v.name),
          };
        });
      }
      return capped.map((v) => ({
        key: v.id,
        vendor: v,
        label: shortVendorName(v.name),
      }));
    }, [eligibleVendors]);

  // Live estimated RM savings range for the active discount tier
  const savingsRangeLabel = useMemo(() => {
    if (!nextDiscount || eligibleVendors.length === 0) return null;
    const multiplier = filters.mode === "squad" ? filters.partySize : 1;
    const savings = eligibleVendors.map(
      (v) => v.signaturePriceRm * (nextDiscount / 100) * multiplier
    );
    const minSave = Math.max(1, Math.floor(Math.min(...savings)));
    const maxSave = Math.max(minSave, Math.ceil(Math.max(...savings)));
    const attemptNum = Math.min(currentSession.attemptsUsed + 1, 3);
    if (minSave === maxSave) {
      return `Save ~RM${minSave} on Spin ${attemptNum}`;
    }
    return `Save ~RM${minSave}–RM${maxSave} on Spin ${attemptNum}`;
  }, [
    nextDiscount,
    eligibleVendors,
    filters.mode,
    filters.partySize,
    currentSession.attemptsUsed,
  ]);

  const canSpin =
    !isSpinning &&
    !isCooldown &&
    !isSlotLocked &&
    !hasPendingResult &&
    nextDiscount !== null &&
    wheelWedges.length > 0;

  const getOrCreateAudioContext = (): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const handleSpin = () => {
    if (!canSpin) return;

    const targetIndex = Math.floor(Math.random() * wheelWedges.length);
    const chosen = wheelWedges[targetIndex];
    const sliceAngle = 360 / wheelWedges.length;
    const wedgeCenterClockDeg = (targetIndex + 0.5) * sliceAngle;

    // Slight organic offset inside the winning wedge
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.36;
    const desiredMod =
      (360 - ((wedgeCenterClockDeg + jitter) % 360) + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const fullTurns = 5 * 360;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const duration = prefersReduced ? 60 : 3300;
    setSpinDurationMs(duration);
    setIsSpinning(true);
    setRotation((prev) => prev + fullTurns + delta);

    // Clear any prior tick timers
    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];

    // Schedule decelerating mechanical ticks & landing chime
    if (soundEnabled && !prefersReduced) {
      const ctx = getOrCreateAudioContext();
      if (ctx) {
        const totalTicks = 24;
        for (let i = 0; i < totalTicks; i++) {
          const progress = i / totalTicks;
          // Cubic ease-out timing: fast early ticks, slower final ticks
          const delayMs = Math.round(Math.pow(progress, 2.35) * (duration - 140));
          const tid = window.setTimeout(() => {
            playWheelTick(ctx, progress);
          }, delayMs);
          tickTimersRef.current.push(tid);
        }
      }
    }

    timerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      if (soundEnabled && !prefersReduced) {
        const ctx = getOrCreateAudioContext();
        if (ctx) playLandingChime(ctx);
      }
      recordSpinResult(chosen.vendor.id);
    }, duration + 80);
  };

  const wedgeCount = Math.max(wheelWedges.length, 6);
  const sliceAngle = 360 / wedgeCount;
  const cx = 150;
  const cy = 150;
  const radius = 140;

  const attemptNumber = Math.min(currentSession.attemptsUsed + 1, 3);

  return (
    <section
      aria-label="Decaying discount spin wheel"
      className="relative rounded-3xl bg-surface border border-line px-4 pt-5 pb-6 flex flex-col items-center text-center"
    >
      {/* Top Row: Decaying Discount Ladder + Sound Toggle */}
      <div className="w-full max-w-[348px] flex items-center gap-2 mb-5">
        <div className="flex-1 flex items-center justify-between gap-2">
          {discountLadder.map((pct, idx) => {
            const isUsed = idx < currentSession.attemptsUsed;
            const isCurrent =
              !isCooldown &&
              !isSlotLocked &&
              idx === currentSession.attemptsUsed;

            return (
              <div
                key={`${pct}-${idx}`}
                className={`flex-1 rounded-2xl px-2 py-2 border transition-colors ${
                  isCurrent
                    ? "bg-spin-soft border-spin/35 text-spin"
                    : isUsed
                    ? "bg-canvas border-line/70 text-muted/60 line-through"
                    : "bg-canvas border-line/70 text-muted"
                }`}
              >
                <p className="text-[11px] font-medium leading-none">
                  Spin {idx + 1}
                </p>
                <p className="font-display font-extrabold text-lg tabular-nums leading-tight mt-0.5">
                  {pct}%
                </p>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? "Mute wheel sound" : "Enable wheel sound"}
          title={soundEnabled ? "Sound on" : "Sound muted"}
          className={`shrink-0 w-10 h-10 rounded-2xl border flex items-center justify-center transition-colors cursor-pointer ${
            soundEnabled
              ? "bg-canvas border-line text-ink hover:border-ink/40"
              : "bg-track border-line text-muted hover:text-ink"
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Warning Tier Note (80-89) */}
      {trustTier === "warning" && !isSlotLocked && (
        <div className="w-full max-w-[330px] mb-4 px-3 py-2 rounded-xl bg-warn-soft border border-warn/25 text-xs text-ink flex items-center justify-between gap-2 text-left">
          <span>
            Trust Score {student.trustScore} caps Spin 1 at{" "}
            <strong>10% off</strong>.
          </span>
          <button
            type="button"
            onClick={onOpenTrust}
            className="font-semibold text-warn hover:underline shrink-0 cursor-pointer"
          >
            Details
          </button>
        </div>
      )}

      {/* Wheel Stage */}
      <div className="relative w-[286px] h-[286px] sm:w-[300px] sm:h-[300px] flex items-center justify-center my-1">
        {/* Top Fixed Pointer */}
        <div
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-xs"
          aria-hidden="true"
        >
          <svg width="28" height="30" viewBox="0 0 28 30" fill="none">
            <path
              d="M14 28L3 7.5C2.1 5.8 3.3 3.5 5.3 3.5H22.7C24.7 3.5 25.9 5.8 25 7.5L14 28Z"
              fill="#FF3B1F"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Outer Tactile Rim */}
        <div
          className={`w-full h-full rounded-full p-2 border-2 transition-colors ${
            isCooldown || isSlotLocked || isEmpty
              ? "border-line bg-track"
              : "border-ink/12 bg-canvas"
          }`}
        >
          {/* Rotating SVG Wheel */}
          <div
            className="w-full h-full rounded-full overflow-hidden"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? `transform ${spinDurationMs}ms cubic-bezier(0.12, 0.85, 0.18, 1)`
                : "none",
            }}
          >
            <svg
              viewBox="0 0 300 300"
              className={`w-full h-full ${
                isCooldown || isSlotLocked || isEmpty ? "opacity-45" : ""
              }`}
              role="img"
              aria-label={`Spin wheel with ${eligibleVendors.length} Sunway restaurants`}
            >
              {wheelWedges.length > 0
                ? wheelWedges.map((wedge, i) => {
                    const startAngle = i * sliceAngle - 90;
                    const endAngle = (i + 1) * sliceAngle - 90;
                    const midAngle = startAngle + sliceAngle / 2;
                    const fill =
                      i % 3 === 0
                        ? "#FFFFFF"
                        : i % 3 === 1
                        ? "#F7F8FA"
                        : "#FFF1EE";
                    const textColor = i % 3 === 2 ? "#B91C1C" : "#141824";
                    const labelPos = polarToCartesian(
                      cx,
                      cy,
                      radius * 0.65,
                      midAngle
                    );

                    return (
                      <g key={wedge.key}>
                        <path
                          d={describeWedge(cx, cy, radius, startAngle, endAngle)}
                          fill={fill}
                          stroke="#E2E6EE"
                          strokeWidth="1.25"
                        />
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          fill={textColor}
                          fontSize={wheelWedges.length > 7 ? "9.5" : "10.5"}
                          fontWeight="600"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                          className="select-none"
                        >
                          {wedge.label}
                        </text>
                      </g>
                    );
                  })
                : Array.from({ length: 6 }).map((_, i) => {
                    const startAngle = i * 60 - 90;
                    const endAngle = (i + 1) * 60 - 90;
                    return (
                      <path
                        key={i}
                        d={describeWedge(cx, cy, radius, startAngle, endAngle)}
                        fill={i % 2 === 0 ? "#FFFFFF" : "#EEF1F6"}
                        stroke="#E2E6EE"
                        strokeWidth="1.25"
                      />
                    );
                  })}
            </svg>
          </div>
        </div>

        {/* Center Hub */}
        <div
          className={`absolute z-10 w-[86px] h-[86px] rounded-full border-4 border-surface flex flex-col items-center justify-center shadow-sm ${
            isCooldown || isSlotLocked || isEmpty
              ? "bg-track text-muted"
              : "bg-ink text-white"
          }`}
        >
          {isCooldown || isSlotLocked ? (
            <>
              <Lock className="w-5 h-5 mb-0.5" />
              <span className="text-[11px] font-semibold">Locked</span>
            </>
          ) : isEmpty ? (
            <>
              <span className="font-display font-extrabold text-xl tabular-nums">
                0
              </span>
              <span className="text-[11px] font-medium">spots</span>
            </>
          ) : (
            <>
              <span className="font-display font-extrabold text-2xl leading-none tabular-nums">
                {nextDiscount ?? 5}%
              </span>
              <span className="text-[11px] font-medium text-white/80 mt-0.5">
                off bill
              </span>
            </>
          )}
        </div>
      </div>

      {/* Contextual Status & Primary CTA */}
      <div className="w-full max-w-[330px] mt-5 space-y-3">
        {isCooldown ? (
          <div className="rounded-2xl bg-spin-soft border border-spin/25 p-4 text-left space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-spin shrink-0 mt-0.5" />
              <div>
                <p className="font-display font-bold text-sm text-ink">
                  7-day cooldown active
                </p>
                <p className="text-xs text-muted mt-0.5 leading-relaxed">
                  Trust Score is {student.trustScore}/100 (below 80). Spins are
                  paused to protect Sunway partner tables.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenTrust}
              className="w-full py-2.5 px-4 rounded-xl bg-ink text-white text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              View recovery path
            </button>
          </div>
        ) : isSlotLocked ? (
          <div className="rounded-2xl bg-canvas border border-line p-4 space-y-3">
            <div>
              <p className="font-display font-bold text-base text-ink">
                {activeSlotMeta.label} spins finished
              </p>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                This meal slot is closed. Switch to another meal slot above or
                reset this slot to test another round.
              </p>
            </div>
            <button
              type="button"
              onClick={() => resetSlotSession(activeMealSlot)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-surface border border-line text-xs font-semibold text-ink hover:border-ink/40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset {activeSlotMeta.shortLabel} spins</span>
            </button>
          </div>
        ) : isEmpty ? (
          <div className="rounded-2xl bg-canvas border border-line p-4 space-y-3">
            <div>
              <p className="font-display font-bold text-base text-ink">
                No Sunway spots match right now
              </p>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Your current dietary, budget, or distance filters left 0 open
                tables for {activeSlotMeta.label}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {filters.maxDistanceKm < 15 && (
                <button
                  type="button"
                  onClick={() => updateFilters({ maxDistanceKm: 15 })}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-ink text-white text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Widen to 15 km
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    dietary: [],
                    budget: "any",
                    maxDistanceKm: 5,
                  })
                }
                className="flex-1 py-2.5 px-3 rounded-xl bg-surface border border-line text-xs font-semibold text-ink hover:border-ink/40 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-muted">
                <strong className="text-ink tabular-nums">
                  {eligibleVendors.length}
                </strong>{" "}
                {eligibleVendors.length === 1 ? "spot" : "spots"} open for{" "}
                {filters.mode === "solo"
                  ? "Solo dining"
                  : `a squad of ${filters.partySize}`}
              </span>
              {savingsRangeLabel && (
                <span className="px-2.5 py-0.5 rounded-full bg-trust-soft text-trust font-semibold tabular-nums">
                  {savingsRangeLabel}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSpin}
              disabled={!canSpin}
              className="w-full py-3.5 px-5 rounded-2xl bg-spin hover:bg-spin-hover active:scale-[0.99] disabled:opacity-60 text-white font-display font-bold text-base tracking-tight transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isSpinning
                  ? "Picking your Sunway table..."
                  : `Spin for ${nextDiscount}% off`}
              </span>
            </button>
            <p className="text-[11px] text-muted">
              Attempt {attemptNumber} of 3 for {activeSlotMeta.label}. Passing
              lowers your next discount.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
