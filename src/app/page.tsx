"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { INITIAL_VENDORS } from "@/lib/vendors";
import type {
  EtaMinutes,
  MealSlot,
  SpinFilters,
  SpinResponse,
  StudentBootstrapResponse,
} from "@/lib/types";
import {
  MEAL_SLOT_OPTIONS,
  ModeAndFiltersBar,
} from "@/components/student/ModeAndFiltersBar";
import { SpinWheel } from "@/components/student/SpinWheel";
import { DecisionSheet } from "@/components/student/DecisionSheet";
import { BookingTicket } from "@/components/student/BookingTicket";
import { TrustHistoryBand } from "@/components/student/TrustHistoryBand";

const DEFAULT_FILTERS: SpinFilters = {
  dietary: [],
  budget: "any",
  maxDistanceKm: 5,
  mode: "solo",
  partySize: 1,
};

export default function StudentHomePage() {
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [bootstrap, setBootstrap] = useState<StudentBootstrapResponse | null>(
    null
  );
  const [mealSlot, setMealSlot] = useState<MealSlot | null>(null);
  const [filters, setFilters] = useState<SpinFilters>(DEFAULT_FILTERS);
  const [spinError, setSpinError] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [revealedSpin, setRevealedSpin] = useState<SpinResponse | null>(null);

  const fetchBootstrap = useCallback(
    async (slotOverride: MealSlot | null, currentFilters: SpinFilters) => {
      const params = new URLSearchParams();
      if (slotOverride) params.set("slot", slotOverride);
      if (currentFilters.dietary.length > 0) {
        params.set("dietary", currentFilters.dietary.join(","));
      }
      params.set("budget", currentFilters.budget);
      params.set("maxDistanceKm", String(currentFilters.maxDistanceKm));
      params.set("mode", currentFilters.mode);
      params.set("partySize", String(currentFilters.partySize));

      try {
        const res = await fetch(`/api/student/bootstrap?${params.toString()}`, {
          cache: "no-store",
        });

        if (res.status === 401) {
          setUnauthenticated(true);
          setBootstrap(null);
          setLoading(false);
          return;
        }

        if (!res.ok) {
          setLoading(false);
          return;
        }

        const data = (await res.json()) as StudentBootstrapResponse;
        setUnauthenticated(false);
        setBootstrap(data);
        setMealSlot((prev) => prev ?? data.currentMealSlot);
        setLoading(false);
      } catch {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchBootstrap(mealSlot, filters);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchBootstrap, mealSlot, filters]);

  // Reset to clean Spin stage when user clicks Home or SpinEat in AppShell
  useEffect(() => {
    const onHomeReset = () => {
      setRevealedSpin(null);
      setSpinError(null);
      setDecisionError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("spineat-home-reset", onHomeReset);
    return () => window.removeEventListener("spineat-home-reset", onHomeReset);
  }, []);

  const handleRequestSpin = useCallback(async (): Promise<SpinResponse | null> => {
    setSpinError(null);
    setDecisionError(null);
    const activeSlot = mealSlot ?? bootstrap?.currentMealSlot ?? "lunch";

    try {
      const res = await fetch("/api/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealSlot: activeSlot,
          filters,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSpinError(
          typeof payload.error === "string"
            ? payload.error
            : "Could not spin right now. Please try again."
        );
        return null;
      }

      return payload as SpinResponse;
    } catch {
      setSpinError("Network error while spinning. Please try again.");
      return null;
    }
  }, [mealSlot, bootstrap?.currentMealSlot, filters]);

  const handleSpinLanded = useCallback(
    (result: SpinResponse) => {
      setRevealedSpin(result);
      setBootstrap((prev) =>
        prev
          ? {
              ...prev,
              session: result.session,
            }
          : prev
      );
    },
    []
  );

  const handleAcceptSpin = useCallback(
    async (etaMinutes: EtaMinutes) => {
      if (!bootstrap) return;
      const activeSlot = mealSlot ?? bootstrap.currentMealSlot;
      const vendorId =
        revealedSpin?.vendor.id ??
        bootstrap.session.pendingVendor?.id ??
        bootstrap.session.currentResultVendorId ??
        undefined;

      setSubmittingDecision(true);
      setDecisionError(null);

      try {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mealSlot: activeSlot,
            vendorId,
            partySize: filters.partySize,
            etaMinutes,
          }),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          setDecisionError(
            typeof payload.error === "string"
              ? payload.error
              : "Could not lock this table."
          );
          setSubmittingDecision(false);
          return;
        }

        setRevealedSpin(null);
        setSubmittingDecision(false);
        await fetchBootstrap(activeSlot, filters);
      } catch {
        setDecisionError("Network error while booking table.");
        setSubmittingDecision(false);
      }
    },
    [bootstrap, mealSlot, revealedSpin, filters, fetchBootstrap]
  );

  const handleRejectSpin = useCallback(async () => {
    if (!bootstrap) return;
    const activeSlot = mealSlot ?? bootstrap.currentMealSlot;
    setSubmittingDecision(true);
    setDecisionError(null);

    try {
      await fetch("/api/spin/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mealSlot: activeSlot }),
      });
    } finally {
      setRevealedSpin(null);
      setSubmittingDecision(false);
      await fetchBootstrap(activeSlot, filters);
    }
  }, [bootstrap, mealSlot, filters, fetchBootstrap]);

  const handleCancelBooking = useCallback(
    async (bookingId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
          method: "POST",
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error:
              typeof payload.error === "string"
                ? payload.error
                : "Could not cancel booking.",
          };
        }
        window.dispatchEvent(new Event("spineat-auth-change"));
        await fetchBootstrap(mealSlot, filters);
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while cancelling." };
      }
    },
    [fetchBootstrap, mealSlot, filters]
  );

  const handleRunningLate = useCallback(
    async (bookingId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(`/api/bookings/${bookingId}/late-ping`, {
          method: "POST",
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error:
              typeof payload.error === "string"
                ? payload.error
                : "Could not send courtesy ping.",
          };
        }
        await fetchBootstrap(mealSlot, filters);
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while notifying vendor." };
      }
    },
    [fetchBootstrap, mealSlot, filters]
  );

  // Loading Band
  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-3.5rem)] bg-page text-fg flex items-center justify-center px-5">
        <p className="text-sm text-fg-muted">
          Loading Bandar Sunway tables...
        </p>
      </div>
    );
  }

  // Unauthenticated Full-Screen Apple Light-First / Dark-Adaptive Landing Stage
  if (unauthenticated || !bootstrap) {
    const featuredSpots = INITIAL_VENDORS.slice(0, 6);

    return (
      <div className="w-full">
        <section className="w-full bg-page bg-texture-stage text-fg min-h-[calc(100vh-3.5rem)] flex flex-col justify-between border-b border-hairline">
          <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-14 sm:py-20 flex-1 flex flex-col justify-center">
            <h1 className="font-display font-semibold tracking-tight text-5xl sm:text-7xl lg:text-8xl leading-[1.02] max-w-[14ch]">
              Spin for dinner. Lock 20% off in Sunway.
            </h1>
            <p className="text-base sm:text-lg text-fg-muted max-w-[46ch] mt-6 leading-relaxed">
              Stop scrolling menus between lectures. Spin once for a verified
              Bandar Sunway table at 20% off, decide in 60 seconds, and show
              your QR code at the counter.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-9">
              <Link
                href="/login"
                className="px-7 py-4 bg-accent hover:bg-accent-hover text-white font-medium text-base rounded-[4px] transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="px-7 py-4 bg-page border border-hairline hover:border-fg text-fg font-normal text-base rounded-[4px] transition-colors"
              >
                Create account
              </Link>
            </div>
          </div>

          {/* Full-Bleed Sunway Dish Photography Strip */}
          <div
            aria-label="Featured Bandar Sunway dishes"
            className="w-full border-t border-hairline grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {featuredSpots.map((spot) => (
              <div
                key={spot.id}
                className="relative aspect-[4/3] w-full overflow-hidden border-r border-b lg:border-b-0 border-hairline last:border-r-0 bg-band"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={spot.imageUrl}
                  alt={`${spot.signatureDish} at ${spot.name}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-3 text-white">
                  <p className="text-xs font-semibold leading-tight truncate">
                    {spot.name}
                  </p>
                  <p className="text-[11px] text-white/80 truncate mt-0.5">
                    {spot.signatureDish}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 3-Column Apple Band Mechanics Strip */}
          <div className="w-full bg-band bg-texture-grid text-fg border-t border-hairline">
            <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-3">
              <div className="py-8 md:pr-8 border-b md:border-b-0 md:border-r border-hairline">
                <p className="font-display font-semibold tracking-tight text-2xl sm:text-3xl">
                  20% to 10% to 5%
                </p>
                <p className="text-sm text-fg-muted mt-2 leading-relaxed">
                  First spin unlocks the biggest student discount. Passing
                  removes that shop and steps down your next tier.
                </p>
              </div>
              <div className="py-8 md:px-8 border-b md:border-b-0 md:border-r border-hairline">
                <p className="font-display font-semibold tracking-tight text-2xl sm:text-3xl">
                  60-second lock
                </p>
                <p className="text-sm text-fg-muted mt-2 leading-relaxed">
                  Pick your ETA (15, 30, or 45 min), lock a Solo or Squad table,
                  and ping +10 min grace if class runs late.
                </p>
              </div>
              <div className="py-8 md:pl-8">
                <p className="font-display font-semibold tracking-tight text-2xl sm:text-3xl">
                  Trust Score 100
                </p>
                <p className="text-sm text-fg-muted mt-2 leading-relaxed">
                  Verify arrival with your QR or 4-digit code to protect your
                  20% tier across Sunway Geo, SS15, PJS 11, and USJ.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const activeSlot = mealSlot ?? bootstrap.currentMealSlot;

  const slotActiveBooking =
    bootstrap.bookings.find(
      (b) => b.mealSlot === activeSlot && b.status === "active"
    ) ?? null;

  const otherSlotActiveBooking =
    bootstrap.activeBooking && bootstrap.activeBooking.mealSlot !== activeSlot
      ? bootstrap.activeBooking
      : null;

  const otherSlotLabel = otherSlotActiveBooking
    ? MEAL_SLOT_OPTIONS.find((s) => s.id === otherSlotActiveBooking.mealSlot)
        ?.label ?? otherSlotActiveBooking.mealSlot
    : "";

  const activeVendorForTicket = slotActiveBooking
    ? bootstrap.allVendors.find((v) => v.id === slotActiveBooking.vendorId) ??
      null
    : null;

  // Show DecisionSheet either right after wheel animation lands OR if reloaded with an active pending spin
  const pendingVendor =
    revealedSpin?.vendor ?? bootstrap.session.pendingVendor ?? null;
  const pendingDiscount =
    revealedSpin?.discountPercent ?? bootstrap.session.pendingDiscount ?? null;
  const pendingExpiresAt =
    revealedSpin?.pendingExpiresAt ?? bootstrap.session.resultExpiresAt ?? null;

  return (
    <div className="w-full">
      <ModeAndFiltersBar
        mealSlot={activeSlot}
        onMealSlotChange={(nextSlot) => {
          setSpinError(null);
          setRevealedSpin(null);
          setMealSlot(nextSlot);
        }}
        filters={filters}
        onFiltersChange={(nextFilters) => {
          setSpinError(null);
          setFilters(nextFilters);
        }}
      />

      {otherSlotActiveBooking && (
        <div className="w-full bg-accent text-white border-b border-hairline">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
            <p className="text-xs sm:text-sm font-medium truncate">
              Active {otherSlotLabel} table locked at{" "}
              {otherSlotActiveBooking.vendorName} (
              {otherSlotActiveBooking.discountPercent}% off)
            </p>
            <button
              type="button"
              onClick={() => setMealSlot(otherSlotActiveBooking.mealSlot)}
              className="shrink-0 px-3.5 py-1.5 bg-white text-black text-xs font-medium rounded-[4px] cursor-pointer"
            >
              View pass
            </button>
          </div>
        </div>
      )}

      {slotActiveBooking ? (
        <BookingTicket
          booking={slotActiveBooking}
          vendor={activeVendorForTicket}
          onCancelBooking={handleCancelBooking}
          onRunningLate={handleRunningLate}
        />
      ) : (
        <SpinWheel
          mealSlot={activeSlot}
          session={bootstrap.session}
          eligibleVendors={bootstrap.eligibleVendors}
          nextDiscount={bootstrap.nextDiscount}
          trustScore={bootstrap.user.trustScore}
          filters={filters}
          spinError={spinError}
          onRequestSpin={handleRequestSpin}
          onSpinLanded={handleSpinLanded}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          onWidenDistance={() =>
            setFilters((prev) => ({ ...prev, maxDistanceKm: 15 }))
          }
        />
      )}

      <TrustHistoryBand
        user={bootstrap.user}
        stats={bootstrap.stats}
        bookings={bootstrap.bookings}
        trustEvents={bootstrap.trustEvents}
      />

      {pendingVendor && pendingDiscount && pendingExpiresAt && (
        <DecisionSheet
          vendor={pendingVendor}
          discountPercent={pendingDiscount}
          expiresAt={pendingExpiresAt}
          mealSlot={activeSlot}
          session={bootstrap.session}
          partySize={filters.partySize}
          trustScore={bootstrap.user.trustScore}
          submitting={submittingDecision}
          error={decisionError}
          onAccept={handleAcceptSpin}
          onReject={handleRejectSpin}
        />
      )}
    </div>
  );
}
