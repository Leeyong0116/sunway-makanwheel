"use client";

import React, { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Share2,
  Users,
  XCircle,
} from "lucide-react";
import type { Booking, VendorDTO } from "@/lib/types";
import { MEAL_SLOT_OPTIONS } from "./ModeAndFiltersBar";

export interface BookingTicketProps {
  booking: Booking;
  vendor?: VendorDTO | null;
  onCancelBooking: (bookingId: string) => Promise<{ ok: boolean; error?: string }>;
  onRunningLate: (bookingId: string) => Promise<{ ok: boolean; error?: string }>;
}

function formatMinutesSeconds(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function BookingTicket({
  booking,
  vendor,
  onCancelBooking,
  onRunningLate,
}: BookingTicketProps) {
  const [graceSecondsLeft, setGraceSecondsLeft] = useState(600);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [latePingError, setLatePingError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busyAction, setBusyAction] = useState<"late" | "cancel" | null>(null);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  const slotLabel =
    MEAL_SLOT_OPTIONS.find((s) => s.id === booking.mealSlot)?.label ??
    booking.mealSlot;

  const arriveByLabel = useMemo(() => {
    const arriveDate = new Date(booking.arriveBy);
    return arriveDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [booking.arriveBy]);

  useEffect(() => {
    const updateGrace = () => {
      const diff = Math.max(
        0,
        Math.ceil((booking.graceCancelUntil - Date.now()) / 1000)
      );
      setGraceSecondsLeft(diff);
    };

    const immediate = window.setTimeout(updateGrace, 0);
    const interval = window.setInterval(updateGrace, 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [booking.graceCancelUntil]);

  const discountedEstimate = (
    booking.signaturePriceRm *
    (1 - booking.discountPercent / 100)
  ).toFixed(2);

  const canGraceCancel = graceSecondsLeft > 0;

  const handleCancel = async () => {
    setBusyAction("cancel");
    const res = await onCancelBooking(booking.id);
    setBusyAction(null);
    if (!res.ok) {
      setCancelError(res.error ?? "Unable to cancel this booking.");
    } else {
      setCancelError(null);
      setConfirmingCancel(false);
    }
  };

  const handleRunningLate = async () => {
    setBusyAction("late");
    const res = await onRunningLate(booking.id);
    setBusyAction(null);
    if (!res.ok) {
      setLatePingError(res.error ?? "Unable to notify vendor right now.");
    } else {
      setLatePingError(null);
    }
  };

  const handleCopyWhatsapp = async () => {
    const msg = `SpinEat Sunway squad locked: ${booking.vendorName} (${booking.vendorArea}) with ${booking.discountPercent}% off for ${booking.partySize} pax. Arrive by ${arriveByLabel}. Check-in code: ${booking.checkInCode}`;
    try {
      await navigator.clipboard.writeText(msg);
    } catch {
      // Fallback for non-secure contexts
    }
    setCopiedWhatsapp(true);
    window.setTimeout(() => setCopiedWhatsapp(false), 2200);
  };

  return (
    <section
      aria-label="Active booking pass"
      className="w-full bg-ds-canvas-cream text-ds-ink border-b border-ds-hairline-light"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Column: Booking Details & Controls */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-ds-hairline-light pb-4">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-ds-ink">
              <CheckCircle2 className="w-4 h-4" />
              <span>Table locked</span>
            </span>
            <span className="px-3 py-1 bg-ds-primary text-ds-aloe-10 font-display font-light display-thin text-sm tabular-nums rounded-[2px]">
              {booking.discountPercent}% off
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display font-light display-thin text-3xl sm:text-5xl leading-[1.06]">
              {booking.vendorName}
            </h1>
            <p className="text-sm text-ds-shade-60 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>{booking.vendorArea}</span>
            </p>
          </div>

          {/* Hairline Spec Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-b border-ds-hairline-light">
            <div className="py-3.5 pr-4 border-b sm:border-b-0 border-r border-ds-hairline-light">
              <p className="text-[11px] text-ds-shade-50">Meal slot</p>
              <p className="text-sm font-medium mt-0.5">{slotLabel}</p>
            </div>
            <div className="py-3.5 pl-4 sm:px-4 border-b sm:border-b-0 sm:border-r border-ds-hairline-light">
              <p className="text-[11px] text-ds-shade-50">Party</p>
              <p className="text-sm font-medium mt-0.5 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>
                  {booking.partySize === 1
                    ? "Solo (1)"
                    : `Squad (${booking.partySize})`}
                </span>
              </p>
            </div>
            <div className="py-3.5 pr-4 sm:px-4 border-r border-ds-hairline-light">
              <p className="text-[11px] text-ds-shade-50">Arrive by</p>
              <p className="text-sm font-medium tabular-nums mt-0.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{arriveByLabel}</span>
              </p>
            </div>
            <div className="py-3.5 pl-4">
              <p className="text-[11px] text-ds-shade-50">Est. dish</p>
              <p className="font-display font-light display-thin text-lg tabular-nums mt-0.5">
                RM {discountedEstimate}
              </p>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ds-shade-50">Signature pick</span>
            <span className="font-medium text-right">
              {booking.signatureDish}{" "}
              <span className="text-ds-shade-50 line-through font-normal tabular-nums ml-1">
                RM {booking.signaturePriceRm.toFixed(2)}
              </span>
            </span>
          </div>

          {/* Courtesy Ping & Actions */}
          <div className="space-y-2.5 pt-2">
            {booking.latePingSent ? (
              <div className="px-4 py-3 border border-ds-hairline-light bg-ds-pistachio-10 text-xs font-medium text-ds-ink flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Vendor notified (+10 min grace, no trust penalty)</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRunningLate}
                className="w-full py-3 px-4 border border-ds-primary hover:bg-ds-primary hover:text-ds-on-primary disabled:opacity-50 text-ds-ink text-xs font-medium rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <BellRing className="w-4 h-4" />
                <span>
                  {busyAction === "late"
                    ? "Notifying vendor..."
                    : "Running late (+10m)"}
                </span>
              </button>
            )}
            {latePingError && (
              <p className="text-xs text-danger font-medium">{latePingError}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {vendor?.mapsUrl && (
                <a
                  href={vendor.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 px-4 bg-ds-primary text-ds-on-primary hover:opacity-90 text-xs font-medium rounded-[2px] transition-opacity flex items-center justify-center gap-1.5"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {booking.partySize > 1 && (
                <button
                  type="button"
                  onClick={handleCopyWhatsapp}
                  className="py-3 px-4 bg-ds-aloe-10 hover:bg-ds-pistachio-10 text-ds-ink text-xs font-medium rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {copiedWhatsapp ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied WhatsApp invite</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Copy WhatsApp invite</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* 10-Minute Grace Cancel */}
          <div className="pt-4 border-t border-ds-hairline-light">
            {canGraceCancel ? (
              confirmingCancel ? (
                <div className="border border-danger p-4 space-y-3 bg-ds-canvas-light">
                  <p className="text-xs font-medium text-ds-ink">
                    Cancel this table within your 10-minute grace window?
                  </p>
                  <p className="text-xs text-ds-shade-60 leading-relaxed">
                    No Trust Score penalty. Your remaining spins for {slotLabel}{" "}
                    will close immediately.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleCancel}
                      className="py-2.5 px-3 bg-danger text-ds-on-primary text-xs font-medium rounded-[2px] cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === "cancel"
                        ? "Cancelling..."
                        : "Confirm cancel"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      className="py-2.5 px-3 border border-ds-hairline-light text-ds-ink text-xs font-medium rounded-[2px] cursor-pointer"
                    >
                      Keep table
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-ds-ink tabular-nums">
                      Grace cancel open ({formatMinutesSeconds(graceSecondsLeft)})
                    </p>
                    <p className="text-xs text-ds-shade-50 mt-0.5">
                      No trust penalty, but {slotLabel} spins close.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(true)}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 border border-ds-hairline-light hover:border-danger hover:text-danger text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel booking</span>
                  </button>
                </div>
              )
            ) : (
              <p className="text-xs text-ds-shade-50">
                The 10-minute grace cancel window has ended. Show up at{" "}
                {booking.vendorName} to protect your Trust Score.
              </p>
            )}

            {cancelError && (
              <p className="text-xs text-danger font-medium mt-2">
                {cancelError}
              </p>
            )}
          </div>
        </div>

        {/* Right Column: QR Code & Giant 4-Digit Code */}
        <div className="lg:col-span-5 lg:border-l border-ds-hairline-light lg:pl-10 flex flex-col items-center justify-center text-center space-y-5">
          <p className="text-xs font-normal text-ds-shade-50">
            Present this QR or 4-digit code at the counter
          </p>

          <div className="p-4 border border-ds-hairline-light bg-ds-canvas-light inline-flex items-center justify-center">
            <QRCodeSVG
              value={booking.qrPayload}
              size={188}
              fgColor="#000000"
              bgColor="#ffffff"
              level="M"
            />
          </div>

          <div>
            <p className="text-xs text-ds-shade-50">Check-in code</p>
            <p className="font-display font-light display-thin text-5xl tracking-[0.22em] text-ds-ink tabular-nums mt-1 pl-[0.22em]">
              {booking.checkInCode}
            </p>
          </div>

          <p className="text-xs text-ds-shade-50 tabular-nums">
            Booking ref {booking.id}
          </p>
        </div>
      </div>
    </section>
  );
}
