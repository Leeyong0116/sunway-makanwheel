"use client";

import React from "react";
import { MapPin, ChevronDown } from "lucide-react";
import type { Booking, MealSlot, Vendor } from "@/lib/types";
import { MEAL_SLOTS } from "@/lib/store";

interface VendorHeaderProps {
  vendors: Vendor[];
  selectedVendorId: string;
  onSelectVendor: (id: string) => void;
  bookings: Booking[];
  activeMealSlot: MealSlot;
}

export function VendorHeader({
  vendors,
  selectedVendorId,
  onSelectVendor,
  bookings,
  activeMealSlot,
}: VendorHeaderProps) {
  const selectedVendor =
    selectedVendorId === "all"
      ? null
      : vendors.find((v) => v.id === selectedVendorId) ?? null;

  const scopedBookings = selectedVendor
    ? bookings.filter((b) => b.vendorId === selectedVendor.id)
    : bookings;

  const upcomingCount = scopedBookings.filter(
    (b) => b.status === "active"
  ).length;

  const checkedInCount = scopedBookings.filter(
    (b) => b.status === "checked-in"
  ).length;

  const remainingSlotTables = selectedVendor
    ? selectedVendor.quotas[activeMealSlot].enabled
      ? selectedVendor.quotas[activeMealSlot].remainingTables
      : 0
    : vendors.reduce((sum, v) => {
        const q = v.quotas[activeMealSlot];
        return sum + (q.enabled ? q.remainingTables : 0);
      }, 0);

  const activeSlotMeta =
    MEAL_SLOTS.find((s) => s.id === activeMealSlot) ?? MEAL_SLOTS[1];

  return (
    <section
      aria-label="Vendor summary"
      className="bg-surface border border-line rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-ink truncate">
            {selectedVendor ? selectedVendor.name : "All Sunway partner counters"}
          </h1>
          <p className="mt-1 text-sm text-muted flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {selectedVendor ? (
              <>
                <span className="inline-flex items-center gap-1 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-muted shrink-0" />
                  {selectedVendor.area}
                </span>
                <span>{selectedVendor.signatureDish}</span>
                <span className="tabular-nums">
                  RM {selectedVendor.signaturePriceRm.toFixed(2)}
                </span>
              </>
            ) : (
              <span>
                Live check-in desk across {vendors.length} Bandar Sunway eateries
              </span>
            )}
          </p>
        </div>

        {/* Eatery Switcher */}
        <div className="relative shrink-0 sm:w-64">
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
      </div>

      {/* Live Key Numbers Strip */}
      <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-3 sm:gap-6">
        <div>
          <p className="font-display font-extrabold text-2xl sm:text-3xl tabular-nums text-ink leading-none">
            {upcomingCount}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-muted">
            Upcoming tables
          </p>
        </div>

        <div className="border-l border-line pl-3 sm:pl-6">
          <p className="font-display font-extrabold text-2xl sm:text-3xl tabular-nums text-trust leading-none">
            {checkedInCount}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-muted">
            Checked in today
          </p>
        </div>

        <div className="border-l border-line pl-3 sm:pl-6">
          <p className="font-display font-extrabold text-2xl sm:text-3xl tabular-nums text-ink leading-none">
            {remainingSlotTables}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-muted">
            {activeSlotMeta.shortLabel} seats left
          </p>
        </div>
      </div>
    </section>
  );
}
