"use client";

import React, { useState } from "react";
import type {
  AuthUserDTO,
  Booking,
  StudentStats,
  TrustEvent,
} from "@/lib/types";
import { MEAL_SLOT_OPTIONS } from "./ModeAndFiltersBar";

export interface TrustHistoryBandProps {
  user: AuthUserDTO;
  stats: StudentStats;
  bookings: Booking[];
  trustEvents: TrustEvent[];
}

export function TrustHistoryBand({
  user,
  stats,
  bookings,
  trustEvents,
}: TrustHistoryBandProps) {
  const [view, setView] = useState<"bookings" | "trust">("bookings");

  const trustTierLabel =
    user.trustScore >= 90
      ? "Full 20% unlocked"
      : user.trustScore >= 80
      ? "Capped at 10% off"
      : "7-day cooldown";

  const trustColor =
    user.trustScore >= 90
      ? "text-ok"
      : user.trustScore >= 80
      ? "text-fg"
      : "text-danger";

  return (
    <section
      aria-label="Trust score, savings passport, and history"
      className="w-full min-w-0 overflow-x-hidden bg-band bg-texture-grid text-fg border-t border-hairline"
    >
      {/* Horizontal Architectural KPI Strip */}
      <div className="border-b border-hairline">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-2 lg:grid-cols-4">
          <div className="py-6 pr-4 border-b lg:border-b-0 border-r border-hairline">
            <p className="text-xs text-fg-muted">Trust Score</p>
            <p
              className={`font-display font-semibold tracking-tight text-3xl sm:text-4xl tabular-nums mt-1 ${trustColor}`}
            >
              {user.trustScore}
              <span className="text-base font-sans font-normal text-fg-muted">
                /100
              </span>
            </p>
            <p className="text-xs text-fg-muted mt-1">{trustTierLabel}</p>
          </div>

          <div className="py-6 pl-4 lg:px-6 border-b lg:border-b-0 lg:border-r border-hairline">
            <p className="text-xs text-fg-muted">Saved RM</p>
            <p className="font-display font-semibold tracking-tight text-3xl sm:text-4xl tabular-nums text-fg mt-1">
              RM {stats.totalSavedRm.toFixed(2)}
            </p>
            <p className="text-xs text-fg-muted mt-1">{user.campus}</p>
          </div>

          <div className="py-6 pr-4 lg:px-6 border-r border-hairline">
            <p className="text-xs text-fg-muted">Spots tried</p>
            <p className="font-display font-semibold tracking-tight text-3xl sm:text-4xl tabular-nums text-fg mt-1">
              {stats.uniqueSpotsVisited}
            </p>
            <p className="text-xs text-fg-muted mt-1">Bandar Sunway</p>
          </div>

          <div className="py-6 pl-4 lg:pl-6">
            <p className="text-xs text-fg-muted">On-time streak</p>
            <p className="font-display font-semibold tracking-tight text-3xl sm:text-4xl tabular-nums text-accent mt-1">
              {stats.onTimeStreak}
            </p>
            <p className="text-xs text-fg-muted mt-1">
              {stats.totalCheckIns} verified arrivals
            </p>
          </div>
        </div>
      </div>

      {/* Hairline History Table */}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display font-semibold tracking-tight text-2xl text-fg">
            {view === "bookings" ? "Booking history" : "Trust activity"}
          </h2>

          <select
            aria-label="History view"
            value={view}
            onChange={(e) => setView(e.target.value as "bookings" | "trust")}
            className="select-apple"
          >
            <option value="bookings">Booking history</option>
            <option value="trust">Trust log</option>
          </select>
        </div>

        {view === "bookings" ? (
          bookings.length === 0 ? (
            <p className="text-sm text-fg-muted py-6 border-t border-hairline">
              No bookings yet. Spin the wheel above to lock your first Sunway
              table.
            </p>
          ) : (
            <div className="w-full max-w-full overflow-x-auto border-t border-hairline">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-hairline text-xs text-fg-muted">
                    <th className="py-3 pr-4 font-normal">Restaurant</th>
                    <th className="py-3 px-4 font-normal">Slot</th>
                    <th className="py-3 px-4 font-normal">Party</th>
                    <th className="py-3 px-4 font-normal">Discount</th>
                    <th className="py-3 px-4 font-normal">Code</th>
                    <th className="py-3 pl-4 font-normal text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.slice(0, 12).map((b) => {
                    const slotLabel =
                      MEAL_SLOT_OPTIONS.find((s) => s.id === b.mealSlot)
                        ?.label ?? b.mealSlot;
                    const statusLabel =
                      b.status === "checked-in"
                        ? "Checked in"
                        : b.status === "active"
                        ? "Active"
                        : b.status === "no-show"
                        ? "No-show"
                        : "Cancelled";
                    const statusClass =
                      b.status === "checked-in"
                        ? "text-ok"
                        : b.status === "active"
                        ? "text-accent"
                        : b.status === "no-show"
                        ? "text-danger"
                        : "text-fg-muted";

                    return (
                      <tr
                        key={b.id}
                        className="border-b border-soft hover:bg-band-alt transition-colors"
                      >
                        <td className="py-3.5 pr-4 font-medium text-fg">
                          {b.vendorName}
                          <span className="block text-xs font-normal text-fg-muted">
                            {b.vendorArea}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-fg-muted">
                          {slotLabel}
                        </td>
                        <td className="py-3.5 px-4 text-fg-muted tabular-nums">
                          {b.partySize === 1
                            ? "Solo (1)"
                            : `Squad (${b.partySize})`}
                        </td>
                        <td className="py-3.5 px-4 font-display font-semibold text-base tabular-nums text-fg">
                          {b.discountPercent}%
                        </td>
                        <td className="py-3.5 px-4 font-display font-semibold text-base tabular-nums text-fg-muted">
                          {b.checkInCode}
                        </td>
                        <td
                          className={`py-3.5 pl-4 text-right font-medium ${statusClass}`}
                        >
                          {statusLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : trustEvents.length === 0 ? (
          <p className="text-sm text-fg-muted py-6 border-t border-hairline">
            No trust events recorded yet.
          </p>
        ) : (
          <div className="w-full max-w-full overflow-x-auto border-t border-hairline">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-hairline text-xs text-fg-muted">
                  <th className="py-3 pr-4 font-normal">Event</th>
                  <th className="py-3 px-4 font-normal">Restaurant</th>
                  <th className="py-3 px-4 font-normal text-right">Delta</th>
                  <th className="py-3 pl-4 font-normal text-right">
                    Resulting score
                  </th>
                </tr>
              </thead>
              <tbody>
                {trustEvents.slice(0, 12).map((evt) => (
                  <tr
                    key={evt.id}
                    className="border-b border-soft hover:bg-band-alt transition-colors"
                  >
                    <td className="py-3.5 pr-4 font-normal text-fg">
                      {evt.reason}
                    </td>
                    <td className="py-3.5 px-4 text-fg-muted">
                      {evt.vendorName ?? user.campus}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-display font-semibold text-base tabular-nums ${
                        evt.delta > 0
                          ? "text-ok"
                          : evt.delta < 0
                          ? "text-danger"
                          : "text-fg-muted"
                      }`}
                    >
                      {evt.delta > 0
                        ? `+${evt.delta}`
                        : evt.delta < 0
                        ? evt.delta
                        : "0"}
                    </td>
                    <td className="py-3.5 pl-4 text-right font-display font-semibold text-base tabular-nums text-fg">
                      {evt.resultingScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
