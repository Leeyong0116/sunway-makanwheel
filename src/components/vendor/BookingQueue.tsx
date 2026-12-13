"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  User,
  Users,
  Clock,
  AlertTriangle,
  RotateCcw,
  CloudRain,
} from "lucide-react";
import type { Booking, BookingStatus } from "@/lib/types";
import type { ActionResult } from "@/lib/store";
import { MEAL_SLOTS } from "@/lib/store";

interface BookingQueueProps {
  bookings: Booking[];
  selectedVendorId: string;
  hydrated: boolean;
  onConfirmArrival: (bookingId: string) => ActionResult;
  onMarkNoShow: (bookingId: string) => ActionResult;
  onUndoNoShow: (bookingId: string) => ActionResult;
}

type StatusFilter = "all" | BookingStatus;

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Upcoming" },
  { id: "checked-in", label: "Checked in" },
  { id: "no-show", label: "No-show" },
  { id: "cancelled", label: "Cancelled" },
];

function formatClock(ts: number): string {
  return new Intl.DateTimeFormat("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ts));
}

export function BookingQueue({
  bookings,
  selectedVendorId,
  hydrated,
  onConfirmArrival,
  onMarkNoShow,
  onUndoNoShow,
}: BookingQueueProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [notice, setNotice] = useState<string | null>(null);

  const scopedBookings =
    selectedVendorId === "all"
      ? bookings
      : bookings.filter((b) => b.vendorId === selectedVendorId);

  const visibleBookings =
    statusFilter === "all"
      ? scopedBookings
      : scopedBookings.filter((b) => b.status === statusFilter);

  const countByStatus = (id: StatusFilter) =>
    id === "all"
      ? scopedBookings.length
      : scopedBookings.filter((b) => b.status === id).length;

  const getSlotLabel = (slotId: Booking["mealSlot"]) =>
    MEAL_SLOTS.find((s) => s.id === slotId)?.shortLabel ?? slotId;

  const handleArrival = (booking: Booking) => {
    onConfirmArrival(booking.id);
    setNotice(
      `Checked in ${booking.studentName} (${booking.discountPercent}% off honored, +3 trust).`
    );
  };

  const handleNoShow = (booking: Booking) => {
    onMarkNoShow(booking.id);
    setNotice(
      `Marked ${booking.studentName} as no-show (-10 student trust applied).`
    );
  };

  const handleUndoNoShow = (booking: Booking) => {
    onUndoNoShow(booking.id);
    setNotice(
      `Forgave no-show for ${booking.studentName}. Restored +10 trust and marked checked in.`
    );
  };

  const statusPill = (status: BookingStatus) => {
    switch (status) {
      case "active":
        return "bg-warn-soft text-warn border-warn/25";
      case "checked-in":
        return "bg-trust-soft text-trust border-trust/25";
      case "no-show":
        return "bg-spin-soft text-spin border-spin/25";
      case "cancelled":
        return "bg-track text-muted border-line";
    }
  };

  const statusLabel = (status: BookingStatus) => {
    switch (status) {
      case "active":
        return "Upcoming";
      case "checked-in":
        return "Checked in";
      case "no-show":
        return "No-show";
      case "cancelled":
        return "Cancelled";
    }
  };

  return (
    <section
      aria-label="Live booking queue"
      className="bg-surface border border-line rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-ink">
            Booking queue
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Confirm arrivals, spot running-late pings, or forgive mistakes.
          </p>
        </div>

        {/* Status Filter Pills */}
        <div
          role="tablist"
          aria-label="Filter bookings by status"
          className="flex flex-wrap items-center gap-1.5"
        >
          {STATUS_FILTERS.map((tab) => {
            const count = countByStatus(tab.id);
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-ink text-white"
                    : "bg-track text-muted hover:text-ink"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? "text-white/80" : "text-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-3 px-3.5 py-2.5 rounded-xl bg-canvas border border-line text-xs font-medium text-ink flex items-center justify-between gap-2"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-muted hover:text-ink text-xs font-semibold shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Queue List */}
      {visibleBookings.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-line bg-canvas/60 px-4 py-8 text-left">
          <p className="text-sm font-semibold text-ink">
            {scopedBookings.length === 0
              ? "No bookings in queue yet"
              : `No ${statusLabel(statusFilter as BookingStatus).toLowerCase()} bookings`}
          </p>
          <p className="mt-1 text-xs sm:text-sm text-muted max-w-md leading-relaxed">
            {scopedBookings.length === 0
              ? "When a Sunway student spins and locks a table, their booking and 4-digit check-in code appear here immediately."
              : "Switch to another status filter above to see the rest of today's tables."}
          </p>
          {scopedBookings.length === 0 && (
            <Link
              href="/"
              className="mt-3 inline-flex items-center px-3.5 py-2 rounded-xl bg-spin hover:bg-spin-hover text-white text-xs font-semibold transition-colors"
            >
              Open Student Spin
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {visibleBookings.map((booking) => (
            <li
              key={booking.id}
              className="py-3.5 first:pt-1 last:pb-0 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm sm:text-base text-ink">
                      {booking.studentName}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusPill(
                        booking.status
                      )}`}
                    >
                      {statusLabel(booking.status)}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-spin-soft text-spin font-display font-bold text-xs tabular-nums">
                      {booking.discountPercent}% off
                    </span>
                    {booking.noShowUndone && booking.status === "checked-in" && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-track text-muted text-[11px] font-medium">
                        No-show forgiven
                      </span>
                    )}
                  </div>

                  {/* Running Late (+10m) Courtesy Ping Banner */}
                  {booking.status === "active" && booking.latePingSent && (
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-warn-soft border border-warn/25 text-warn text-xs font-semibold">
                      <CloudRain className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Running late (+10 min courtesy notified — student is on
                        the way)
                      </span>
                    </div>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    {selectedVendorId === "all" && (
                      <span className="font-medium text-ink">
                        {booking.vendorName}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      {booking.mode === "squad" ? (
                        <Users className="w-3.5 h-3.5" />
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                      {booking.mode === "squad"
                        ? `Squad (${booking.partySize})`
                        : "Solo (1)"}
                    </span>
                    <span>{getSlotLabel(booking.mealSlot)}</span>
                    <span className="tabular-nums">
                      {booking.etaMinutes}m ETA
                    </span>
                    {hydrated && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        Arrive by {formatClock(booking.arriveBy)}
                      </span>
                    )}
                  </div>
                </div>

                {/* 4-digit check-in code badge */}
                <div className="shrink-0 text-right">
                  <span className="block text-[11px] text-muted">Code</span>
                  <span className="font-display font-extrabold text-lg tracking-wider tabular-nums text-ink">
                    {booking.checkInCode}
                  </span>
                </div>
              </div>

              {/* Action row for active bookings */}
              {booking.status === "active" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleArrival(booking)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust hover:bg-trust/90 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm arrival</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNoShow(booking)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-surface hover:bg-spin-soft hover:border-spin/30 text-spin text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Mark no-show (-10 trust)</span>
                  </button>
                </div>
              )}

              {/* Humane forgiveness action for no-show bookings */}
              {booking.status === "no-show" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUndoNoShow(booking)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-canvas hover:bg-trust-soft hover:border-trust/30 hover:text-trust text-ink text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Undo no-show (+10 trust)</span>
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
