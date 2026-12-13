"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Lock, ShieldAlert, Volume2, VolumeX } from "lucide-react";
import type {
  DiscountPercent,
  MealSlot,
  SpinFilters,
  SpinResponse,
  SpinSessionDTO,
  VendorDTO,
} from "@/lib/types";
import { MEAL_SLOT_OPTIONS } from "./ModeAndFiltersBar";

export interface SpinWheelProps {
  mealSlot: MealSlot;
  session: SpinSessionDTO;
  eligibleVendors: VendorDTO[];
  nextDiscount: DiscountPercent | null;
  trustScore: number;
  filters: SpinFilters;
  spinError: string | null;
  onRequestSpin: () => Promise<SpinResponse | null>;
  onSpinLanded: (result: SpinResponse) => void;
  onResetFilters: () => void;
  onWidenDistance: () => void;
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
    const freq = 880 - progress * 260;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.022);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  } catch {
    // Ignore restricted audio environments
  }
}

function playLandingChime(ctx: AudioContext) {
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 783.99];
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
    // Ignore restricted audio environments
  }
}

export function SpinWheel({
  mealSlot,
  session,
  eligibleVendors,
  nextDiscount,
  trustScore,
  filters,
  spinError,
  onRequestSpin,
  onSpinLanded,
  onResetFilters,
  onWidenDistance,
}: SpinWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [spinDurationMs, setSpinDurationMs] = useState(3200);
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

  const slotLabel =
    MEAL_SLOT_OPTIONS.find((s) => s.id === mealSlot)?.label ?? "Lunch";

  const isCooldown = trustScore < 80;
  const isWarning = trustScore >= 80 && trustScore < 90;
  const isSlotLocked = session.lockedOut && !session.activeBookingId;
  const hasPendingResult = Boolean(session.currentResultVendorId);
  const isEmpty = !isCooldown && !isSlotLocked && eligibleVendors.length === 0;

  const discountLadder: DiscountPercent[] = isWarning
    ? [10, 5, 5]
    : [20, 10, 5];

  const wheelWedges: { key: string; vendor: VendorDTO; label: string }[] =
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

  const savingsRangeLabel = useMemo(() => {
    if (!nextDiscount || eligibleVendors.length === 0) return null;
    const multiplier = filters.partySize > 1 ? filters.partySize : 1;
    const savings = eligibleVendors.map(
      (v) => v.signaturePriceRm * (nextDiscount / 100) * multiplier
    );
    const minSave = Math.max(1, Math.floor(Math.min(...savings)));
    const maxSave = Math.max(minSave, Math.ceil(Math.max(...savings)));
    const attemptNum = Math.min(session.attemptsUsed + 1, 3);
    if (minSave === maxSave) {
      return `Save ~RM${minSave} on Spin ${attemptNum}`;
    }
    return `Save ~RM${minSave}–RM${maxSave} on Spin ${attemptNum}`;
  }, [nextDiscount, eligibleVendors, filters.partySize, session.attemptsUsed]);

  const canSpin =
    !isSpinning &&
    !isRequesting &&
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

  const handleSpinClick = async () => {
    if (!canSpin) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let ctx: AudioContext | null = null;
    if (soundEnabled && !prefersReduced) {
      ctx = getOrCreateAudioContext();
    }

    setIsRequesting(true);
    const result = await onRequestSpin();
    setIsRequesting(false);

    if (!result) return;

    // Locate server-picked vendor on the wheel (fallback to random wedge if >10 eligible)
    const foundIdx = wheelWedges.findIndex((w) => w.vendor.id === result.vendor.id);
    const targetIndex =
      foundIdx >= 0 ? foundIdx : Math.floor(Math.random() * wheelWedges.length);

    const sliceAngle = 360 / wheelWedges.length;
    const wedgeCenterClockDeg = (targetIndex + 0.5) * sliceAngle;
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.34;
    const desiredMod =
      (360 - ((wedgeCenterClockDeg + jitter) % 360) + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const fullTurns = 5 * 360;

    const duration = prefersReduced ? 60 : 3200;
    setSpinDurationMs(duration);
    setIsSpinning(true);
    setRotation((prev) => prev + fullTurns + delta);

    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];

    if (ctx && soundEnabled && !prefersReduced) {
      const totalTicks = 24;
      for (let i = 0; i < totalTicks; i++) {
        const progress = i / totalTicks;
        const delayMs = Math.round(Math.pow(progress, 2.35) * (duration - 140));
        const tid = window.setTimeout(() => {
          playWheelTick(ctx!, progress);
        }, delayMs);
        tickTimersRef.current.push(tid);
      }
    }

    timerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      if (ctx && soundEnabled && !prefersReduced) {
        playLandingChime(ctx);
      }
      onSpinLanded(result);
    }, duration + 80);
  };

  const wedgeCount = Math.max(wheelWedges.length, 6);
  const sliceAngle = 360 / wedgeCount;
  const cx = 160;
  const cy = 160;
  const radius = 152;
  const attemptNumber = Math.min(session.attemptsUsed + 1, 3);

  return (
    <section
      aria-label="SpinEat Sunway spin wheel stage"
      className="w-full bg-ds-canvas-night text-ds-on-dark min-h-[calc(100vh-8.5rem)] flex flex-col justify-center py-8 sm:py-10"
    >
      <div className="max-w-[680px] w-full mx-auto px-5 flex flex-col items-center text-center">
        {/* Top Row: Hairline Discount Ladder + Sound Toggle */}
        <div className="w-full max-w-[420px] flex items-stretch border border-ds-hairline-dark mb-7">
          {discountLadder.map((pct, idx) => {
            const isUsed = idx < session.attemptsUsed;
            const isCurrent =
              !isCooldown && !isSlotLocked && idx === session.attemptsUsed;

            return (
              <div
                key={`${pct}-${idx}`}
                className={`flex-1 py-2.5 px-2 border-r border-ds-hairline-dark transition-colors ${
                  isCurrent
                    ? "bg-ds-surface-elevated-dark text-ds-aloe-10"
                    : isUsed
                    ? "bg-ds-canvas-night text-ds-shade-50 line-through"
                    : "bg-ds-canvas-night text-ds-shade-40"
                }`}
              >
                <p className="text-[11px] font-normal leading-none">
                  Spin {idx + 1}
                </p>
                <p className="font-display font-light display-thin text-2xl tabular-nums leading-tight mt-1">
                  {pct}%
                </p>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? "Mute wheel sound" : "Enable wheel sound"}
            className="px-3.5 bg-ds-canvas-night hover:bg-ds-surface-elevated-dark text-xs font-medium text-ds-shade-40 hover:text-ds-on-dark flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-ds-aloe-10" />
                <span className="hidden xs:inline">Sound on</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span className="hidden xs:inline">Muted</span>
              </>
            )}
          </button>
        </div>

        {/* Warning Tier Notice (80-89) */}
        {isWarning && !isSlotLocked && (
          <div className="w-full max-w-[420px] mb-5 px-4 py-2.5 border border-ds-aloe-10/40 bg-ds-canvas-night-elevated text-xs text-ds-on-dark text-left">
            Trust Score {trustScore}/100 caps Spin 1 at{" "}
            <strong className="text-ds-aloe-10 font-medium">10% off</strong>.
            Show up on time to recover +3 per check-in.
          </div>
        )}

        {/* Monumental SVG Wheel */}
        <div className="relative w-[304px] h-[304px] sm:w-[348px] sm:h-[348px] flex items-center justify-center my-1">
          {/* Fixed Aloe Mint Pointer at 12 o'clock */}
          <div
            className="absolute -top-3 left-1/2 -translate-x-1/2 z-20"
            aria-hidden="true"
          >
            <svg width="26" height="28" viewBox="0 0 26 28" fill="none">
              <path
                d="M13 26L2 4H24L13 26Z"
                fill="var(--color-ds-aloe-10, #c1fbd4)"
                stroke="var(--color-ds-canvas-night, #000000)"
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* Outer Hairline Wheel Ring */}
          <div
            className={`w-full h-full rounded-full p-1.5 border ${
              isCooldown || isSlotLocked || isEmpty
                ? "border-ds-hairline-dark"
                : "border-ds-link-cool-1/40"
            }`}
          >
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
                viewBox="0 0 320 320"
                className={`w-full h-full ${
                  isCooldown || isSlotLocked || isEmpty ? "opacity-35" : ""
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
                          ? "var(--color-ds-canvas-night-elevated, #0a0a0a)"
                          : i % 3 === 1
                          ? "var(--color-ds-surface-elevated-dark, #1e2c31)"
                          : "var(--color-ds-canvas-night, #000000)";
                      const textColor =
                        i % 3 === 2
                          ? "var(--color-ds-aloe-10, #c1fbd4)"
                          : "var(--color-ds-on-dark, #ffffff)";
                      const labelPos = polarToCartesian(
                        cx,
                        cy,
                        radius * 0.66,
                        midAngle
                      );

                      return (
                        <g key={wedge.key}>
                          <path
                            d={describeWedge(
                              cx,
                              cy,
                              radius,
                              startAngle,
                              endAngle
                            )}
                            fill={fill}
                            stroke="var(--color-ds-hairline-dark, #1e2c31)"
                            strokeWidth="1"
                          />
                          <text
                            x={labelPos.x}
                            y={labelPos.y}
                            fill={textColor}
                            fontSize={wheelWedges.length > 7 ? "9.5" : "10.5"}
                            fontWeight="500"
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
                          fill={
                            i % 2 === 0
                              ? "var(--color-ds-canvas-night-elevated, #0a0a0a)"
                              : "var(--color-ds-surface-elevated-dark, #1e2c31)"
                          }
                          stroke="var(--color-ds-hairline-dark, #1e2c31)"
                          strokeWidth="1"
                        />
                      );
                    })}
              </svg>
            </div>
          </div>

          {/* Center Architectural Hub */}
          <div
            className={`absolute z-10 w-[96px] h-[96px] rounded-full border flex flex-col items-center justify-center ${
              isCooldown || isSlotLocked || isEmpty
                ? "bg-ds-canvas-night-elevated border-ds-hairline-dark text-ds-shade-40"
                : "bg-ds-canvas-night border-ds-aloe-10 text-ds-aloe-10"
            }`}
          >
            {isCooldown || isSlotLocked ? (
              <>
                <Lock className="w-5 h-5 mb-0.5" />
                <span className="text-[11px] font-medium">Locked</span>
              </>
            ) : isEmpty ? (
              <>
                <span className="font-display font-light display-thin text-2xl tabular-nums">
                  0
                </span>
                <span className="text-[11px]">spots</span>
              </>
            ) : (
              <>
                <span className="font-display font-light display-thin text-3xl leading-none tabular-nums">
                  {nextDiscount ?? 5}%
                </span>
                <span className="text-[11px] font-normal text-ds-shade-30 mt-1">
                  off bill
                </span>
              </>
            )}
          </div>
        </div>

        {/* Action & State Footer */}
        <div className="w-full max-w-[420px] mt-7 space-y-3">
          {spinError && (
            <div className="px-4 py-2.5 border border-danger text-danger text-xs text-left">
              {spinError}
            </div>
          )}

          {isCooldown ? (
            <div className="border border-danger bg-ds-canvas-night-elevated p-5 text-left space-y-2">
              <div className="flex items-center gap-2 text-danger">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <p className="font-display font-light display-thin text-lg">
                  7-day cooldown active
                </p>
              </div>
              <p className="text-xs text-ds-shade-40 leading-relaxed">
                Your Trust Score is {trustScore}/100 (below 80). Spins are
                paused to protect Bandar Sunway partner tables until cooldown
                ends.
              </p>
            </div>
          ) : isSlotLocked ? (
            <div className="border border-ds-hairline-dark bg-ds-canvas-night-elevated p-5 text-left space-y-2">
              <p className="font-display font-light display-thin text-lg text-ds-on-dark">
                {slotLabel} spins closed
              </p>
              <p className="text-xs text-ds-shade-40 leading-relaxed">
                All spins for {slotLabel} are used or closed. Choose another
                meal slot in the bar above to spin for your next meal.
              </p>
            </div>
          ) : isEmpty ? (
            <div className="border border-ds-hairline-dark bg-ds-canvas-night-elevated p-5 text-left space-y-3">
              <div>
                <p className="font-display font-light display-thin text-lg text-ds-on-dark">
                  No Sunway spots match right now
                </p>
                <p className="text-xs text-ds-shade-40 mt-1 leading-relaxed">
                  Your current dietary, distance, or budget filters left 0 open
                  tables for {slotLabel}.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {filters.maxDistanceKm < 15 && (
                  <button
                    type="button"
                    onClick={onWidenDistance}
                    className="py-2.5 px-3 bg-ds-aloe-10 hover:bg-ds-pistachio-10 text-ds-ink text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                  >
                    Widen to 15 km
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="py-2.5 px-3 bg-ds-canvas-night border border-ds-hairline-dark hover:border-ds-link-cool-1 text-ds-on-dark text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-xs border-b border-ds-hairline-dark pb-2.5">
                <span className="text-ds-shade-40">
                  <strong className="text-ds-on-dark font-medium tabular-nums">
                    {eligibleVendors.length}
                  </strong>{" "}
                  {eligibleVendors.length === 1 ? "spot" : "spots"} ready for{" "}
                  {filters.partySize === 1
                    ? "Solo"
                    : `Squad (${filters.partySize})`}
                </span>
                {savingsRangeLabel && (
                  <span className="text-ds-aloe-10 font-medium tabular-nums">
                    {savingsRangeLabel}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleSpinClick}
                disabled={!canSpin}
                className="w-full py-4 px-6 bg-ds-aloe-10 hover:bg-ds-pistachio-10 disabled:opacity-50 text-ds-ink font-medium text-base tracking-tight rounded-[2px] transition-colors cursor-pointer"
              >
                {isRequesting
                  ? "Locking spin..."
                  : isSpinning
                  ? "Spinning Bandar Sunway..."
                  : `Spin for ${nextDiscount}% off`}
              </button>

              <p className="text-xs text-ds-shade-40">
                Attempt {attemptNumber} of 3 for {slotLabel}. Passing lowers
                your next discount.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
