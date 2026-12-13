"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import type { Booking } from "@/lib/types";

interface CheckInPanelProps {
  vendorId: string;
  onCheckIn: (
    codeOrToken: string
  ) => Promise<{ ok: boolean; booking?: Booking; error?: string }>;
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

const QR_READER_ELEMENT_ID = "spineat-vendor-qr-reader";

export function CheckInPanel({ vendorId, onCheckIn }: CheckInPanelProps) {
  const [codeInput, setCodeInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const scannerRef = useRef<Html5QrcodeInstance | null>(null);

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
  }, [vendorId]);

  const submitCode = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) {
      setFeedback({
        type: "error",
        text: "Enter a 4-digit check-in code or scan the student's QR pass.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const res = await onCheckIn(clean);
    setSubmitting(false);

    if (res.ok && res.booking) {
      setCodeInput("");
      setFeedback({
        type: "success",
        text: `Verified ${res.booking.studentName} (${
          res.booking.partySize === 1
            ? "Solo"
            : `Squad of ${res.booking.partySize}`
        }). Honor ${res.booking.discountPercent}% off. Student trust +3 applied.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error ?? "No active booking matches that code.",
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCode(codeInput);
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
        text: "Camera unavailable — enter the 4-digit code to verify arrival.",
      });
      return;
    }

    setCameraStarting(true);
    setCameraActive(true);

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
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (decodedText) => {
          void stopCamera();
          void submitCode(decodedText);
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
        text: "Camera unavailable — enter the 4-digit code to verify arrival.",
      });
    }
  };

  return (
    <section
      aria-label="Arrival check-in bar"
      className="w-full min-w-0 overflow-x-hidden bg-ds-aloe-10 text-ds-ink border-b border-ds-hairline-light"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <h2 className="font-display font-light display-thin text-2xl sm:text-3xl text-ds-ink leading-tight">
              Check-in counter
            </h2>
            <p className="mt-1 text-sm text-ds-ink/75">
              Verify arrival to confirm the exact student discount and award +3
              trust.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-wrap sm:flex-nowrap items-stretch gap-2.5"
          >
            <label htmlFor="vendor-checkin-code" className="sr-only">
              4-digit check-in code
            </label>
            <input
              id="vendor-checkin-code"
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
              className="input-light w-40 sm:w-44 h-11 font-display font-medium text-lg tracking-[0.2em] tabular-nums bg-ds-canvas-light border-ds-ink placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:tracking-normal"
            />

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-5 rounded-[2px] bg-ds-primary hover:bg-ds-surface-elevated-dark text-ds-on-primary text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer shrink-0"
            >
              {submitting ? "Verifying..." : "Verify arrival"}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleCamera()}
              className="h-11 px-4 rounded-[2px] border border-ds-ink bg-transparent hover:bg-ds-pistachio-10 text-ds-ink text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              {cameraActive ? (
                <>
                  <CameraOff className="w-4 h-4" />
                  <span>Close camera</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Scan camera QR</span>
                </>
              )}
            </button>
          </form>
        </div>

        {cameraActive && (
          <div className="mt-5 pt-5 border-t border-ds-ink/20">
            <div
              id={QR_READER_ELEMENT_ID}
              className="w-full max-w-[320px] bg-ds-canvas-night text-ds-on-dark"
            />
            <p className="mt-2 text-xs font-medium text-ds-ink/80">
              {cameraStarting
                ? "Starting camera..."
                : "Point the camera at the student's SpinEat QR pass."}
            </p>
          </div>
        )}

        {feedback && (
          <p
            role="status"
            className={`mt-4 pt-3.5 border-t border-ds-ink/20 text-sm font-medium ${
              feedback.type === "error"
                ? "text-ds-ink underline"
                : "text-ds-ink"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
}
