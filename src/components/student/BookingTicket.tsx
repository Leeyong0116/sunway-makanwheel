"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Share2,
  Store,
  Users,
  XCircle,
} from "lucide-react";
import { MEAL_SLOTS, useSpinEat } from "@/lib/store";
import type { Booking } from "@/lib/types";

interface BookingTicketProps {
  booking: Booking;
}

function formatMinutesSeconds(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function BookingTicket({ booking }: BookingTicketProps) {
  const { vendors, cancelBooking, sendRunningLatePing } = useSpinEat();
  const [graceSecondsLeft, setGraceSecondsLeft] = useState(600);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [latePingError, setLatePingError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  const vendor = vendors.find((v) => v.id === booking.vendorId);
  const slotMeta =
    MEAL_SLOTS.find((s) => s.id === booking.mealSlot) ?? MEAL_SLOTS[1];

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

  const handleCancel = () => {
    const res = cancelBooking(booking.id);
    if (!res.ok) {
      setCancelError(res.error ?? "Unable to cancel this booking.");
    } else {
      setCancelError(null);
      setConfirmingCancel(false);
    }
  };

  const handleRunningLate = () => {
    const res = sendRunningLatePing(booking.id);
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
      aria-label="Active booking ticket"
      className="rounded-3xl bg-surface border border-line overflow-hidden"
    >
      {/* Top Header Strip */}
      <div className="px-5 pt-5 pb-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-trust-soft text-trust text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Table locked</span>
          </span>

          <span className="inline-flex items-center px-3 py-1 rounded-full bg-spin text-white font-display font-extrabold text-sm tabular-nums">
            {booking.discountPercent}% off
          </span>
        </div>

        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink tracking-tight leading-snug">
            {booking.vendorName}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted">
            <span className="inline-flex items-center gap-1 text-ink font-medium">
              <MapPin className="w-3.5 h-3.5 text-muted" />
              {booking.vendorArea}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-canvas border border-line">
              {slotMeta.label}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-canvas border border-line">
              <Users className="w-3 h-3" />
              {booking.mode === "solo"
                ? "Solo (1)"
                : `Squad (${booking.partySize})`}
            </span>
          </div>
        </div>

        {/* Dish Estimate */}
        <div className="rounded-2xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted">Signature pick</p>
            <p className="text-sm font-semibold text-ink truncate">
              {booking.signatureDish}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] text-muted line-through tabular-nums">
              RM {booking.signaturePriceRm.toFixed(2)}
            </p>
            <p className="font-display font-bold text-base text-spin tabular-nums">
              RM {discountedEstimate}
            </p>
          </div>
        </div>
      </div>

      {/* Tactile Perforated Ticket Divider */}
      <div className="relative h-5 flex items-center ticket-divider">
        <div className="w-full border-t border-dashed border-line mx-4" />
      </div>

      {/* Center QR & 4-Digit Code Block */}
      <div className="px-5 pt-2 pb-5 flex flex-col items-center text-center">
        <p className="text-xs text-muted mb-3">
          Show this QR or 4-digit code at the counter
        </p>

        <div className="p-3.5 rounded-2xl bg-white border border-line inline-flex items-center justify-center">
          <QRCodeSVG
            value={booking.qrPayload}
            size={156}
            fgColor="#141824"
            bgColor="#FFFFFF"
            level="M"
          />
        </div>

        <div className="mt-4">
          <p className="text-xs text-muted">Check-in code</p>
          <p className="font-display font-extrabold text-3xl tracking-[0.22em] text-ink tabular-nums mt-0.5 pl-[0.22em]">
            {booking.checkInCode}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1 tabular-nums text-ink font-medium">
            <Clock className="w-3.5 h-3.5 text-muted" />
            {arriveByLabel
              ? `Arrive by ${arriveByLabel}`
              : `Arrive within ${booking.etaMinutes} min`}
          </span>
          <span className="tabular-nums">Ref {booking.id}</span>
        </div>

        {/* Running Late (+10m) Humane Courtesy */}
        <div className="w-full mt-4">
          {booking.latePingSent ? (
            <div className="rounded-2xl bg-trust-soft border border-trust/25 px-3.5 py-2.5 text-xs text-trust font-semibold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Vendor notified (+10 min grace, no trust penalty)</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleRunningLate}
              className="w-full py-2.5 px-4 rounded-xl bg-warn-soft/70 hover:bg-warn-soft border border-warn/25 text-ink text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <BellRing className="w-3.5 h-3.5 text-warn" />
              <span>Running late (+10m)</span>
            </button>
          )}
          {latePingError && (
            <p className="text-xs text-spin font-medium mt-1.5">
              {latePingError}
            </p>
          )}
        </div>

        {/* Squad WhatsApp Invite Button */}
        {booking.partySize > 1 && (
          <button
            type="button"
            onClick={handleCopyWhatsapp}
            className="w-full mt-2 py-2.5 px-4 rounded-xl bg-trust-soft hover:opacity-95 border border-trust/25 text-trust text-xs font-semibold transition-opacity cursor-pointer flex items-center justify-center gap-1.5"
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

        {/* Navigation & Vendor Demo Actions */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
          {vendor && (
            <a
              href={vendor.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-ink text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <Link
            href="/vendor"
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-canvas border border-line text-ink text-xs font-semibold hover:border-ink/40 transition-colors"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Verify in Vendor Portal</span>
          </Link>
        </div>

        {/* 10-Minute Grace Cancel Section */}
        <div className="w-full mt-5 pt-4 border-t border-line text-left">
          {canGraceCancel ? (
            confirmingCancel ? (
              <div className="rounded-2xl bg-canvas border border-line p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-ink">
                  Cancel this table within your grace window?
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  No Trust Score penalty. Your remaining spins for{" "}
                  {slotMeta.label} will close immediately.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="flex-1 py-2 px-3 rounded-xl bg-spin text-white text-xs font-semibold hover:bg-spin-hover transition-colors cursor-pointer"
                  >
                    Confirm cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(false)}
                    className="flex-1 py-2 px-3 rounded-xl bg-surface border border-line text-ink text-xs font-semibold hover:border-ink/40 transition-colors cursor-pointer"
                  >
                    Keep table
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    Grace cancel open ({formatMinutesSeconds(graceSecondsLeft)})
                  </p>
                  <p className="text-[11px] text-muted leading-snug mt-0.5">
                    No trust penalty, but {slotMeta.shortLabel} spins close.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(true)}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-line text-xs font-semibold text-muted hover:text-spin hover:border-spin/40 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancel table</span>
                </button>
              </div>
            )
          ) : (
            <p className="text-xs text-muted">
              The 10-minute grace cancel window has ended. Check in at{" "}
              {booking.vendorName} to protect your Trust Score.
            </p>
          )}

          {cancelError && (
            <p className="text-xs text-spin font-medium mt-2">{cancelError}</p>
          )}
        </div>
      </div>
    </section>
  );
}
