"use client";

import React, { useState } from "react";
import type { Booking, BookingStatus } from "@/lib/types";

interface BookingQueueProps {
  bookings: Booking[];
  onCheckIn: (
    codeOrToken: string
  ) => Promise<{ ok: boolean; booking?: Booking; error?: string }>;
  onMarkNoShow: (
    bookingId: string
  ) => Promise<{ ok: boolean; booking?: Booking; error?: string }>;
  onUndoNoShow: (
    bookingId: string
  ) => Promise<{ ok: boolean; booking?: Booking; error?: string }>;
}

type StatusFilter = "all" | BookingStatus;

const SLOT_LABELS: Record<Booking["mealSlot"], string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  tea: "Tea",
  dinner: "Dinner",
  supper: "Supper",
};

function formatClock(ts: number): string {
  return new Intl.DateTimeFormat("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ts));
}

function statusText(status: BookingStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "checked-in":
      return "Checked in";
    case "no-show":
      return "No-show";
    case "cancelled":
      return "Cancelled";
  }
}

export function BookingQueue({
  bookings,
  onCheckIn,
  onMarkNoShow,
  onUndoNoShow,
}: BookingQueueProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visibleBookings =
    statusFilter === "all"
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  const handleCheckIn = async (booking: Booking) => {
    setBusyId(booking.id);
    setNotice(null);
    const res = await onCheckIn(booking.checkInCode);
    setBusyId(null);
    if (res.ok) {
      setNotice(
        `Checked in ${booking.studentName}. Honor ${booking.discountPercent}% off (+3 student trust).`
      );
    } else {
      setNotice(res.error ?? "Unable to check in booking.");
    }
  };

  const handleNoShow = async (booking: Booking) => {
    setBusyId(booking.id);
    setNotice(null);
    const res = await onMarkNoShow(booking.id);
    setBusyId(null);
    if (res.ok) {
      setNotice(
        `Marked ${booking.studentName} as no-show (-10 student trust applied).`
      );
    } else {
      setNotice(res.error ?? "Unable to mark no-show.");
    }
  };

  const handleUndo = async (booking: Booking) => {
    setBusyId(booking.id);
    setNotice(null);
    const res = await onUndoNoShow(booking.id);
    setBusyId(null);
    if (res.ok) {
      setNotice(
        `Forgave no-show for ${booking.studentName}. Restored +10 trust and marked checked in.`
      );
    } else {
      setNotice(res.error ?? "Unable to undo no-show.");
    }
  };

  return (
    <section
      aria-label="Live booking queue"
      className="w-full min-w-0 overflow-x-hidden bg-ds-canvas-cream text-ds-ink border-b border-ds-hairline-light"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-light display-thin text-2xl sm:text-3xl text-ds-ink leading-tight">
              Booking queue
            </h2>
            <p className="mt-1 text-sm text-ds-shade-60">
              Live student reservations synced from PostgreSQL.
            </p>
          </div>

          <div className="shrink-0">
            <label htmlFor="booking-status-filter" className="sr-only">
              Filter bookings by status
            </label>
            <select
              id="booking-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="select-light min-w-[180px]"
            >
              <option value="all">All statuses ({bookings.length})</option>
              <option value="active">
                Active ({bookings.filter((b) => b.status === "active").length})
              </option>
              <option value="checked-in">
                Checked in (
                {bookings.filter((b) => b.status === "checked-in").length})
              </option>
              <option value="no-show">
                No-show ({bookings.filter((b) => b.status === "no-show").length}
                )
              </option>
              <option value="cancelled">
                Cancelled (
                {bookings.filter((b) => b.status === "cancelled").length})
              </option>
            </select>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className="mt-5 py-2.5 px-3.5 border border-ds-hairline-light bg-ds-canvas-light text-xs sm:text-sm font-medium text-ds-ink flex items-center justify-between gap-3"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-medium underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-6 w-full max-w-full overflow-x-auto">
          {visibleBookings.length === 0 ? (
            <div className="py-10 border-t border-ds-hairline-light">
              <p className="text-sm font-medium text-ds-ink">
                No bookings match this status.
              </p>
              <p className="mt-1 text-sm text-ds-shade-60">
                New Sunway student reservations appear here immediately once
                locked on the spin wheel.
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left min-w-[740px]">
              <thead>
                <tr className="border-y border-ds-hairline-light text-xs font-medium text-ds-shade-60">
                  <th className="py-3 pr-4">Student</th>
                  <th className="py-3 px-4">Party</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">ETA</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ds-hairline-light text-sm">
                {visibleBookings.map((booking) => {
                  const isBusy = busyId === booking.id;
                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-ds-canvas-light transition-colors"
                    >
                      <td className="py-4 pr-4">
                        <p className="font-medium text-ds-ink">
                          {booking.studentName}
                        </p>
                        <p className="text-xs text-ds-shade-50 mt-0.5">
                          {SLOT_LABELS[booking.mealSlot]} {booking.studentEmail}
                        </p>
                      </td>

                      <td className="py-4 px-4 tabular-nums text-ds-ink">
                        {booking.partySize === 1
                          ? "Solo (1)"
                          : `Squad (${booking.partySize})`}
                      </td>

                      <td className="py-4 px-4 font-display font-medium text-base tracking-wider tabular-nums text-ds-ink">
                        {booking.checkInCode}
                      </td>

                      <td className="py-4 px-4 font-display font-medium tabular-nums text-ds-ink">
                        {booking.discountPercent}% off
                      </td>

                      <td className="py-4 px-4 tabular-nums">
                        <p className="text-ds-ink font-medium">
                          {formatClock(booking.arriveBy)}
                        </p>
                        {booking.latePingSent && booking.status === "active" ? (
                          <p className="text-xs font-medium text-danger mt-0.5">
                            +10m late ping sent
                          </p>
                        ) : (
                          <p className="text-xs text-ds-shade-50 mt-0.5">
                            {booking.etaMinutes}m ETA
                          </p>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`text-xs font-medium ${
                            booking.status === "no-show"
                              ? "text-danger"
                              : booking.status === "checked-in"
                              ? "text-ds-ink"
                              : "text-ds-shade-60"
                          }`}
                        >
                          {statusText(booking.status)}
                        </span>
                        {booking.noShowUndone &&
                          booking.status === "checked-in" && (
                            <p className="text-[11px] text-ds-shade-50 mt-0.5">
                              Forgiven
                            </p>
                          )}
                      </td>

                      <td className="py-4 pl-4 text-right whitespace-nowrap">
                        {booking.status === "active" && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCheckIn(booking)}
                              className="h-8 px-3 rounded-[2px] bg-ds-primary hover:bg-ds-surface-elevated-dark text-ds-on-primary text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              Check in
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleNoShow(booking)}
                              className="h-8 px-3 rounded-[2px] border border-danger text-danger hover:bg-danger hover:text-ds-on-primary text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              No-show
                            </button>
                          </div>
                        )}

                        {booking.status === "no-show" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUndo(booking)}
                            className="h-8 px-3 rounded-[2px] border border-ds-ink text-ds-ink hover:bg-ds-primary hover:text-ds-on-primary text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            Undo no-show
                          </button>
                        )}

                        {(booking.status === "checked-in" ||
                          booking.status === "cancelled") && (
                          <span className="text-xs text-ds-shade-50">
                            Resolved
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
