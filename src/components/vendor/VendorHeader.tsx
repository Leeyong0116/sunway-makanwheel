"use client";

import React from "react";
import { MapPin, ChevronDown, Plus } from "lucide-react";
import type { Booking, MealSlot, Vendor, VendorMetrics } from "@/lib/types";
import { MEAL_SLOTS } from "@/lib/store";

interface VendorHeaderProps {
  vendors: Vendor[];
  selectedVendorId: string;
  onSelectVendor: (id: string) => void;
  bookings: Booking[];
  activeMealSlot: MealSlot;
  metrics: VendorMetrics;
  onOpenOnboard: () => void;
}

export function VendorHeader({
  vendors,
  selectedVendorId,
  onSelectVendor,
  bookings,
  activeMealSlot,
  metrics,
  onOpenOnboard,
}: VendorHeaderProps) {
  const selectedVendor =
    selectedVendorId === "all"
      ? null
      : vendors.find((v) => v.id === selectedVendorId) ?? null;

  const activeSlotMeta =
    MEAL_SLOTS.find((s) => s.id === activeMealSlot) ?? MEAL_SLOTS[1];

  return (
    <section
      aria-label="Vendor summary"
      className="bg-surface border border-line rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-ink truncate">
            {selectedVendor ? selectedVendor.name : "All Sunway partner counters"}
          </h1>
          <p className="mt-1 text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
            {selectedVendor ? (
              <>
                <span className="inline-flex items-center gap-1 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-muted shrink-0" />
                  {selectedVendor.area}
                </span>
                <span>{selectedVendor.campusLandmark}</span>
                <span>
                  {selectedVendor.signatureDish} (RM{" "}
                  {selectedVendor.signaturePriceRm.toFixed(2)})
                </span>
              </>
            ) : (
              <span>
                Live check-in desk across {vendors.length} Bandar Sunway eateries
              </span>
            )}
          </p>
        </div>

        {/* Eatery Switcher + Live Self-Onboarding */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:flex-initial sm:w-60">
            <label htmlFor="vendor-select" className="sr-only">
              Select eatery
            </label>
            <select
              id="vendor-select"
              value={selectedVendorId}
              onChange={(e) => onSelectVendor(e.target.value)}
              className="w-full appearance-none rounded-xl bg-canvas border border-line pl-3.5 pr-9 py-2.5 text-sm font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin cursor-pointer"
            >
              <option value="all">All Sunway Bookings ({bookings.length})</option>
              {vendors.map((v) => {
                const count = bookings.filter(
                  (b) => b.vendorId === v.id && b.status === "active"
                ).length;
                return (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.area}){count > 0 ? ` [${count} active]` : ""}
                  </option>
                );
              })}
            </select>
            <ChevronDown
              className="pointer-events-none w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={onOpenOnboard}
            className="inline-flex items-center justify-center gap-1.5 h-[42px] px-3.5 rounded-xl bg-spin hover:bg-spin-hover text-white text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add your shop</span>
          </button>
        </div>
      </div>

      {/* Live Vendor ROI Strip */}
      <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 sm:grid-cols-5 gap-y-4 gap-x-4">
        <div>
          <p className="font-display font-extrabold text-2xl tabular-nums text-ink leading-none">
            {metrics.upcomingTables}
          </p>
          <p className="mt-1.5 text-xs text-muted">Upcoming tables</p>
        </div>

        <div className="sm:border-l sm:border-line sm:pl-4">
          <p className="font-display font-extrabold text-2xl tabular-nums text-trust leading-none">
            {metrics.checkedInCount}
          </p>
          <p className="mt-1.5 text-xs text-muted">Verified arrivals</p>
        </div>

        <div className="sm:border-l sm:border-line sm:pl-4">
          <p className="font-display font-extrabold text-2xl tabular-nums text-ink leading-none">
            {metrics.showUpRatePct}%
          </p>
          <p className="mt-1.5 text-xs text-muted">Show-up rate</p>
        </div>

        <div className="sm:border-l sm:border-line sm:pl-4">
          <p className="font-display font-extrabold text-2xl tabular-nums text-ink leading-none">
            RM {metrics.estimatedRevenueRm.toFixed(0)}
          </p>
          <p className="mt-1.5 text-xs text-muted">Est. revenue</p>
        </div>

        <div className="col-span-2 sm:col-span-1 pt-3 border-t border-line sm:pt-0 sm:border-t-0 sm:border-l sm:pl-4">
          <p className="font-display font-extrabold text-2xl tabular-nums text-ink leading-none">
            {metrics.seatsLeftForActiveSlot}
          </p>
          <p className="mt-1.5 text-xs text-muted">
            {activeSlotMeta.shortLabel} seats left
          </p>
        </div>
      </div>
    </section>
  );
}
