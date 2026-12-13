"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  Users,
  User,
  AlertCircle,
} from "lucide-react";
import type { Booking } from "@/lib/types";
import type { ActionResult } from "@/lib/store";
import { MEAL_SLOTS } from "@/lib/store";

interface CheckInPanelProps {
  bookings: Booking[];
  selectedVendorId: string;
  onCheckIn: (codeOrId: string) => ActionResult;
}

interface Html5QrcodeInstance {
  start: (
    cameraConfig: { facingMode: string },
    config: { fps: number; qrbox: { width: number; height: number } },
    onSuccess: (decodedText: string) => void,
    onFailure: () => void
  ) => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
}

const QR_READER_ELEMENT_ID = "spineat-qr-reader";

export function CheckInPanel({
  bookings,
  selectedVendorId,
  onCheckIn,
}: CheckInPanelProps) {
  const [codeInput, setCodeInput] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
    booking?: Booking;
  } | null>(null);

  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const activeBookingsRef = useRef<Booking[]>([]);

  const activeBookings = bookings.filter((b) => b.status === "active");
  useEffect(() => {
    activeBookingsRef.current = activeBookings;
  }, [activeBookings]);

  const scopedActive =
    selectedVendorId === "all"
      ? activeBookings
      : activeBookings.filter((b) => b.vendorId === selectedVendorId);

  const trimmed = codeInput.trim();
  const matchedPreview =
    trimmed.length === 4
      ? activeBookings.find((b) => b.checkInCode === trimmed) ?? null
      : null;

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        await instance.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    setCameraActive(false);
    setCameraStarting(false);
  };

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              instance.clear();
            } catch {
              // Ignore cleanup errors
            }
          });
      }
    };
  }, []);

  const resolveBookingInput = (raw: string, list: Booking[]): Booking | null => {
    const clean = raw.trim();
    let lookupId = clean;
    let lookupCode = clean;

    if (clean.startsWith("{")) {
      try {
        const parsed = JSON.parse(clean) as {
          bookingId?: string;
          code?: string;
        };
        if (parsed.bookingId) lookupId = parsed.bookingId;
        if (parsed.code) lookupCode = parsed.code;
      } catch {
        // Treat as raw string
      }
    }

    return (
      list.find(
        (b) =>
          b.checkInCode === lookupCode ||
          b.id.toLowerCase() === lookupId.toLowerCase()
      ) ?? null
    );
  };

  const handleConfirm = (targetInput: string) => {
    const clean = targetInput.trim();
    if (!clean) {
      setFeedback({
        type: "error",
        message: "Enter a 4-digit check-in code or tap Simulate QR scan.",
      });
      return;
    }

    const matched = resolveBookingInput(clean, activeBookingsRef.current);

    if (!matched) {
      setFeedback({
        type: "error",
        message:
          "No active booking matches that code. Check the student's ticket.",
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

  const handleToggleCamera = async () => {
    if (cameraActive || cameraStarting) {
      await stopCamera();
      return;
    }

    setFeedback(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setFeedback({
        type: "error",
        message:
          "Camera unavailable — enter the 4-digit code or use demo scan below.",
      });
      return;
    }

    setCameraStarting(true);
    setCameraActive(true);

    // Wait a frame so the QR reader mount node is present in the DOM
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });

    try {
      const mod = await import("html5-qrcode");
      const Html5QrcodeCtor = mod.Html5Qrcode as unknown as new (
        elementId: string
      ) => Html5QrcodeInstance;

      const scanner = new Html5QrcodeCtor(QR_READER_ELEMENT_ID);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 210, height: 210 } },
        (decodedText) => {
          void stopCamera();
          handleConfirm(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );

      setCameraStarting(false);
    } catch {
      await stopCamera();
      setFeedback({
        type: "error",
        message:
          "Camera unavailable — enter the 4-digit code or use demo scan below.",
      });
    }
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
            Scan a student&apos;s QR ticket or enter their 4-digit code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleCamera()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              cameraActive
                ? "bg-ink text-white"
                : "bg-canvas border border-line hover:bg-track text-ink"
            }`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-3.5 h-3.5" />
                <span>Close camera</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5 text-ink" />
                <span>Scan with camera</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSimulateQr}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-track hover:bg-line/70 text-ink text-xs font-semibold transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-spin" />
            <span>Simulate QR scan</span>
          </button>
        </div>
      </div>

      {/* Live Camera QR Reader Viewport */}
      {cameraActive && (
        <div className="mt-4 rounded-xl border border-line bg-canvas p-3">
          <div
            id={QR_READER_ELEMENT_ID}
            className="w-full max-w-[320px] mx-auto overflow-hidden rounded-lg"
          />
          <p className="mt-2 text-center text-xs text-muted">
            {cameraStarting
              ? "Starting camera..."
              : "Point at the student's SpinEat QR pass to verify automatically."}
          </p>
        </div>
      )}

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
