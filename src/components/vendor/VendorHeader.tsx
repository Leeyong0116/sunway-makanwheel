"use client";

import React from "react";
import type { MealSlot, VendorDTO, VendorMetrics } from "@/lib/types";

interface VendorHeaderProps {
  vendor: VendorDTO;
  vendors: VendorDTO[];
  activeSlot: MealSlot;
  metrics: VendorMetrics;
  onSelectVendor: (vendorId: string) => void;
  onSelectSlot: (slot: MealSlot) => void;
}

const MEAL_SLOT_OPTIONS: { id: MealSlot; label: string }[] = [
  { id: "breakfast", label: "Breakfast (07:00–10:30)" },
  { id: "lunch", label: "Lunch (11:00–14:30)" },
  { id: "tea", label: "Tea (14:30–17:30)" },
  { id: "dinner", label: "Dinner (17:30–21:30)" },
  { id: "supper", label: "Supper (21:30–02:00)" },
];

export function VendorHeader({
  vendor,
  vendors,
  activeSlot,
  metrics,
  onSelectVendor,
  onSelectSlot,
}: VendorHeaderProps) {
  return (
    <section
      aria-label="Vendor overview"
      className="w-full min-w-0 overflow-x-hidden bg-ds-canvas-night text-ds-on-dark border-b border-ds-hairline-dark"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="min-w-0">
            <h1 className="font-display font-light display-thin text-3xl sm:text-5xl text-ds-on-dark leading-[1.08]">
              {vendor.name}
            </h1>
            <p className="mt-3 text-sm text-ds-shade-40 flex flex-wrap items-center gap-x-5 gap-y-1">
              <span className="text-ds-on-dark font-medium">{vendor.area}</span>
              <span className="text-ds-link-cool-1">{vendor.campusLandmark}</span>
              <span>
                {vendor.signatureDish} (RM {vendor.signaturePriceRm.toFixed(2)})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {vendors.length > 1 && (
              <div>
                <label htmlFor="vendor-switcher" className="sr-only">
                  Select eatery
                </label>
                <select
                  id="vendor-switcher"
                  value={vendor.id}
                  onChange={(e) => onSelectVendor(e.target.value)}
                  className="select-dark min-w-[220px]"
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.area})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="vendor-slot-select" className="sr-only">
                Active meal slot
              </label>
              <select
                id="vendor-slot-select"
                value={activeSlot}
                onChange={(e) => onSelectSlot(e.target.value as MealSlot)}
                className="select-dark min-w-[200px]"
              >
                {MEAL_SLOT_OPTIONS.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Oversized Thin-Weight KPI Strip separated by 1px dark hairlines */}
        <div className="mt-9 pt-7 border-t border-ds-hairline-dark grid grid-cols-2 sm:grid-cols-5 gap-y-6">
          <div className="pr-4">
            <p className="font-display font-light display-thin text-3xl sm:text-5xl tabular-nums text-ds-on-dark leading-none">
              {metrics.upcomingTables}
            </p>
            <p className="mt-2.5 text-xs text-ds-shade-40">Upcoming</p>
          </div>

          <div className="sm:border-l sm:border-ds-hairline-dark sm:pl-6 pr-4">
            <p className="font-display font-light display-thin text-3xl sm:text-5xl tabular-nums text-ds-aloe-10 leading-none">
              {metrics.checkedInCount}
            </p>
            <p className="mt-2.5 text-xs text-ds-shade-40">Checked in</p>
          </div>

          <div className="sm:border-l sm:border-ds-hairline-dark sm:pl-6 pr-4">
            <p className="font-display font-light display-thin text-3xl sm:text-5xl tabular-nums text-ds-on-dark leading-none">
              {metrics.showUpRatePct}%
            </p>
            <p className="mt-2.5 text-xs text-ds-shade-40">Show-up rate</p>
          </div>

          <div className="sm:border-l sm:border-ds-hairline-dark sm:pl-6 pr-4">
            <p className="font-display font-light display-thin text-3xl sm:text-5xl tabular-nums text-ds-on-dark leading-none">
              RM {metrics.estimatedRevenueRm.toFixed(0)}
            </p>
            <p className="mt-2.5 text-xs text-ds-shade-40">Est. revenue</p>
          </div>

          <div className="col-span-2 sm:col-span-1 pt-5 border-t border-ds-hairline-dark sm:pt-0 sm:border-t-0 sm:border-l sm:pl-6">
            <p className="font-display font-light display-thin text-3xl sm:text-5xl tabular-nums text-ds-on-dark leading-none">
              {metrics.seatsLeftForActiveSlot}
            </p>
            <p className="mt-2.5 text-xs text-ds-shade-40">Seats left</p>
          </div>
        </div>
      </div>
    </section>
  );
}
