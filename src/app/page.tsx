"use client";

import React, { useState } from "react";
import { Compass, Flame, PiggyBank, Ticket } from "lucide-react";
import { MEAL_SLOTS, useSpinEat } from "@/lib/store";
import { ModeAndFiltersBar } from "@/components/student/ModeAndFiltersBar";
import { SpinWheel } from "@/components/student/SpinWheel";
import { DecisionSheet } from "@/components/student/DecisionSheet";
import { BookingTicket } from "@/components/student/BookingTicket";
import { TrustPanel } from "@/components/student/TrustPanel";

export default function StudentHomePage() {
  const {
    hydrated,
    activeMealSlot,
    setActiveMealSlot,
    bookings,
    activeBooking,
    studentStats,
  } = useSpinEat();

  const [trustOpen, setTrustOpen] = useState(false);

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="flex gap-2">
          <div className="h-8 w-20 rounded-full bg-track" />
          <div className="h-8 w-16 rounded-full bg-track" />
          <div className="h-8 w-16 rounded-full bg-track" />
          <div className="h-8 w-20 rounded-full bg-track" />
        </div>
        <div className="h-[460px] rounded-3xl bg-surface border border-line" />
        <div className="h-16 rounded-2xl bg-surface border border-line" />
      </div>
    );
  }

  const slotActiveBooking =
    bookings.find(
      (b) => b.mealSlot === activeMealSlot && b.status === "active"
    ) ?? null;

  const otherSlotActiveBooking =
    activeBooking && activeBooking.mealSlot !== activeMealSlot
      ? activeBooking
      : null;

  const otherSlotLabel = otherSlotActiveBooking
    ? MEAL_SLOTS.find((s) => s.id === otherSlotActiveBooking.mealSlot)
        ?.shortLabel ?? otherSlotActiveBooking.mealSlot
    : "";

  const pastBookings = bookings.filter((b) => b.status !== "active");

  return (
    <div className="space-y-4">
      <ModeAndFiltersBar />

      {otherSlotActiveBooking && (
        <button
          type="button"
          onClick={() => setActiveMealSlot(otherSlotActiveBooking.mealSlot)}
          className="w-full rounded-2xl bg-trust-soft border border-trust/25 px-4 py-3 flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Ticket className="w-4 h-4 text-trust shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                Active {otherSlotLabel} table at{" "}
                {otherSlotActiveBooking.vendorName}
              </p>
              <p className="text-[11px] text-trust font-medium">
                {otherSlotActiveBooking.discountPercent}% off locked
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-trust shrink-0">
            View ticket
          </span>
        </button>
      )}

      {slotActiveBooking ? (
        <BookingTicket booking={slotActiveBooking} />
      ) : (
        <SpinWheel onOpenTrust={() => setTrustOpen(true)} />
      )}

      {/* Savings & Discovery Passport Strip */}
      <section
        aria-label="Savings and discovery passport"
        className="grid grid-cols-3 gap-2"
      >
        <div className="rounded-2xl bg-surface border border-line px-3 py-2.5">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <PiggyBank className="w-3.5 h-3.5 text-trust shrink-0" />
            <span>Saved</span>
          </div>
          <p className="font-display font-bold text-base text-ink tabular-nums mt-0.5">
            RM {studentStats.totalSavedRm.toFixed(2)}
          </p>
        </div>

        <div className="rounded-2xl bg-surface border border-line px-3 py-2.5">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Compass className="w-3.5 h-3.5 text-muted shrink-0" />
            <span>Sunway spots</span>
          </div>
          <p className="font-display font-bold text-base text-ink tabular-nums mt-0.5">
            {studentStats.uniqueSpotsVisited}
          </p>
        </div>

        <div className="rounded-2xl bg-surface border border-line px-3 py-2.5">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Flame className="w-3.5 h-3.5 text-spin shrink-0" />
            <span>Streak</span>
          </div>
          <p className="font-display font-bold text-base text-ink tabular-nums mt-0.5">
            {studentStats.onTimeStreak}{" "}
            <span className="text-xs font-sans font-normal text-muted">
              on time
            </span>
          </p>
        </div>
      </section>

      <TrustPanel
        open={trustOpen}
        onOpen={() => setTrustOpen(true)}
        onClose={() => setTrustOpen(false)}
      />

      {pastBookings.length > 0 && (
        <section
          aria-label="Recent bookings"
          className="rounded-2xl bg-surface border border-line p-4 space-y-2.5"
        >
          <p className="text-xs font-semibold text-ink">Recent bookings</p>
          <ul className="divide-y divide-line/70">
            {pastBookings.slice(0, 4).map((b) => {
              const statusTone =
                b.status === "checked-in"
                  ? "bg-trust-soft text-trust"
                  : b.status === "no-show"
                  ? "bg-spin-soft text-spin"
                  : "bg-track text-muted";
              const statusLabel =
                b.status === "checked-in"
                  ? "Checked in"
                  : b.status === "no-show"
                  ? "No-show"
                  : "Cancelled";

              return (
                <li
                  key={b.id}
                  className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">
                      {b.vendorName}
                    </p>
                    <p className="text-muted">
                      {b.discountPercent}% off{" "}
                      {b.mode === "solo"
                        ? "Solo"
                        : `Squad (${b.partySize})`}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusTone}`}
                  >
                    {statusLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <DecisionSheet />
    </div>
  );
}
