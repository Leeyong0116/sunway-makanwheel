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
      className="w-full bg-void text-paper border-b border-white/10"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-paper leading-tight">
              {vendor.name}
            </h1>
            <p className="mt-2 text-sm text-muted flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-paper font-medium">{vendor.area}</span>
              <span>{vendor.campusLandmark}</span>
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

        {/* Oversized KPI Strip separated by 1px vertical hairlines */}
        <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-5 gap-y-6">
          <div className="pr-4">
            <p className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper leading-none">
              {metrics.upcomingTables}
            </p>
            <p className="mt-2 text-xs text-muted">Upcoming</p>
          </div>

          <div className="sm:border-l sm:border-white/10 sm:pl-6 pr-4">
            <p className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-lime leading-none">
              {metrics.checkedInCount}
            </p>
            <p className="mt-2 text-xs text-muted">Checked in</p>
          </div>

          <div className="sm:border-l sm:border-white/10 sm:pl-6 pr-4">
            <p className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper leading-none">
              {metrics.showUpRatePct}%
            </p>
            <p className="mt-2 text-xs text-muted">Show-up %</p>
          </div>

          <div className="sm:border-l sm:border-white/10 sm:pl-6 pr-4">
            <p className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper leading-none">
              RM {metrics.estimatedRevenueRm.toFixed(0)}
            </p>
            <p className="mt-2 text-xs text-muted">Est. RM</p>
          </div>

          <div className="col-span-2 sm:col-span-1 pt-4 border-t border-white/10 sm:pt-0 sm:border-t-0 sm:border-l sm:pl-6">
            <p className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-paper leading-none">
              {metrics.seatsLeftForActiveSlot}
            </p>
            <p className="mt-2 text-xs text-muted">Seats left</p>
          </div>
        </div>
      </div>
    </section>
  );
}
