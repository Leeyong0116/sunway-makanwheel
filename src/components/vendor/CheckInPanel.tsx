"use client";

import React, { useState } from "react";
import { QrCode, CheckCircle2, Users, User, AlertCircle } from "lucide-react";
import type { Booking } from "@/lib/types";
import type { ActionResult } from "@/lib/store";
import { MEAL_SLOTS } from "@/lib/store";

interface CheckInPanelProps {
  bookings: Booking[];
  selectedVendorId: string;
  onCheckIn: (codeOrId: string) => ActionResult;
}

export function CheckInPanel({
  bookings,
  selectedVendorId,
  onCheckIn,
}: CheckInPanelProps) {
  const [codeInput, setCodeInput] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
    booking?: Booking;
  } | null>(null);

  const activeBookings = bookings.filter((b) => b.status === "active");
  const scopedActive =
    selectedVendorId === "all"
      ? activeBookings
      : activeBookings.filter((b) => b.vendorId === selectedVendorId);

  const trimmed = codeInput.trim();
  const matchedPreview =
    trimmed.length === 4
      ? activeBookings.find((b) => b.checkInCode === trimmed) ?? null
      : null;

  const handleConfirm = (targetCode: string) => {
    const clean = targetCode.trim();
    if (!clean) {
      setFeedback({
        type: "error",
        message: "Enter a 4-digit check-in code or tap Simulate QR scan.",
      });
      return;
    }

    const matched = activeBookings.find(
      (b) =>
        b.checkInCode === clean || b.id.toLowerCase() === clean.toLowerCase()
    );

    if (!matched) {
      setFeedback({
        type: "error",
        message: "No active booking matches that code. Check the student's ticket.",
      });
      return;
    }

    onCheckIn(matched.checkInCode);
    setFeedback({
      type: "success",
      message: `Checked in ${matched.studentName}. Student trust +3 applied.`,
      booking: { ...matched, status: "checked-in" },
    });
    setCodeInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleConfirm(codeInput);
  };

  const handleSimulateQr = () => {
    const candidate = scopedActive[0] ?? activeBookings[0];
    if (!candidate) {
      setFeedback({
        type: "error",
        message:
          "No active bookings in queue. Spin and lock a table on Student view first.",
      });
      return;
    }
    setFeedback(null);
    setCodeInput(candidate.checkInCode);
  };

  const getSlotLabel = (slotId: Booking["mealSlot"]) =>
    MEAL_SLOTS.find((s) => s.id === slotId)?.label ?? slotId;

  return (
    <section
      aria-label="Quick check-in verifier"
      className="bg-surface border border-line rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg text-ink">
            Quick check-in
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Verify a student&apos;s 4-digit code to see their locked discount.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSimulateQr}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-track hover:bg-line/70 text-ink text-xs font-semibold transition-colors cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5 text-spin" />
          <span>Simulate QR scan</span>
        </button>
      </div>

      {/* Code Entry Form */}
      <form onSubmit={handleSubmit} className="mt-4 flex gap-2.5">
        <div className="flex-1">
          <label htmlFor="checkin-code" className="sr-only">
            4-digit check-in code
          </label>
          <input
            id="checkin-code"
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder="4-digit code"
            value={codeInput}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
              setCodeInput(digits);
              if (feedback) setFeedback(null);
            }}
            className="w-full h-12 rounded-xl bg-canvas border border-line px-4 font-display font-bold text-xl tracking-[0.22em] tabular-nums text-ink placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:tracking-normal placeholder:text-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
          />
        </div>

        <button
          type="submit"
          className="h-12 px-5 rounded-xl bg-ink hover:bg-ink/90 text-white text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          Verify arrival
        </button>
      </form>

      {/* Live Matched Preview before confirmation */}
      {matchedPreview && (
        <div className="mt-4 rounded-xl border border-spin/30 bg-spin-soft/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-spin text-white font-display font-extrabold text-sm tabular-nums">
                Honor {matchedPreview.discountPercent}% off
              </span>
              <p className="mt-2 font-semibold text-base text-ink">
                {matchedPreview.studentName}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1 text-ink font-medium">
                  {matchedPreview.mode === "squad" ? (
                    <Users className="w-3.5 h-3.5 text-muted" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-muted" />
                  )}
                  {matchedPreview.mode === "squad"
                    ? `Squad of ${matchedPreview.partySize}`
                    : "Solo diner"}
                </span>
                <span>{matchedPreview.vendorName}</span>
                <span>{getSlotLabel(matchedPreview.mealSlot)}</span>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {matchedPreview.signatureDish} est. RM{" "}
                {(
                  matchedPreview.signaturePriceRm *
                  (1 - matchedPreview.discountPercent / 100)
                ).toFixed(2)}{" "}
                <span className="line-through opacity-75">
                  RM {matchedPreview.signaturePriceRm.toFixed(2)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleConfirm(matchedPreview.checkInCode)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-trust hover:bg-trust/90 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Confirm check-in (+3 trust)
            </button>
          </div>
        </div>
      )}

      {/* Result Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-xl border p-3.5 flex items-start gap-2.5 ${
            feedback.type === "success"
              ? "bg-trust-soft border-trust/25 text-ink"
              : "bg-spin-soft border-spin/25 text-ink"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-trust shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-spin shrink-0 mt-0.5" />
          )}

          <div className="min-w-0 flex-1">
            {feedback.type === "success" && feedback.booking ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-sm text-trust">
                    Honor {feedback.booking.discountPercent}% off
                  </span>
                  <span className="text-xs font-semibold text-ink">
                    {feedback.booking.studentName}
                  </span>
                  <span className="text-xs text-muted">
                    {feedback.booking.mode === "squad"
                      ? `Squad of ${feedback.booking.partySize}`
                      : "Solo"}
                  </span>
                </div>
                <p className="text-xs text-muted mt-1">
                  {feedback.booking.vendorName} check-in logged. Student earned
                  +3 trust recovery.
                </p>
              </>
            ) : (
              <p className="text-xs sm:text-sm text-ink">{feedback.message}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
