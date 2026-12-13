"use client";

import React from "react";
import { Minus, Plus, ChevronDown } from "lucide-react";
import type { MealSlot, Vendor, VendorQuota } from "@/lib/types";
import { MEAL_SLOTS } from "@/lib/store";

interface QuotaManagerProps {
  vendors: Vendor[];
  selectedVendorId: string;
  onSelectVendor: (id: string) => void;
  activeMealSlot: MealSlot;
  onUpdateQuota: (
    vendorId: string,
    slot: MealSlot,
    patch: Partial<VendorQuota>
  ) => void;
}

export function QuotaManager({
  vendors,
  selectedVendorId,
  onSelectVendor,
  activeMealSlot,
  onUpdateQuota,
}: QuotaManagerProps) {
  const managedVendor =
    selectedVendorId === "all"
      ? vendors[0]
      : vendors.find((v) => v.id === selectedVendorId) ?? vendors[0];

  if (!managedVendor) return null;

  const handleToggle = (slot: MealSlot, currentEnabled: boolean) => {
    onUpdateQuota(managedVendor.id, slot, { enabled: !currentEnabled });
  };

  const handleStep = (slot: MealSlot, currentTotal: number, delta: number) => {
    const nextTotal = Math.max(0, Math.min(30, currentTotal + delta));
    onUpdateQuota(managedVendor.id, slot, { totalTables: nextTotal });
  };

  return (
    <section
      aria-label="Meal slot quota manager"
      className="bg-surface border border-line rounded-2xl p-4 sm:p-5"
    >
      <div>
        <h2 className="font-display font-bold text-lg text-ink">
          Meal slot quotas
        </h2>
        <p className="text-xs sm:text-sm text-muted mt-0.5">
          Toggle open slots and table limits. Changes update the student wheel
          immediately.
        </p>
      </div>

      {/* Inline eatery selector when viewing "All Sunway Bookings" */}
      {selectedVendorId === "all" && (
        <div className="mt-3.5">
          <label
            htmlFor="quota-vendor-select"
            className="block text-xs font-medium text-muted mb-1.5"
          >
            Managing quotas for
          </label>
          <div className="relative">
            <select
              id="quota-vendor-select"
              value={managedVendor.id}
              onChange={(e) => onSelectVendor(e.target.value)}
              className="w-full appearance-none rounded-xl bg-canvas border border-line pl-3 pr-8 py-2 text-xs font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin cursor-pointer"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.area})
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none w-3.5 h-3.5 text-muted absolute right-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>
      )}

      <ul className="mt-4 divide-y divide-line">
        {MEAL_SLOTS.map((slot) => {
          const quota = managedVendor.quotas[slot.id];
          const isCurrent = slot.id === activeMealSlot;
          const isFull = quota.enabled && quota.remainingTables === 0;

          return (
            <li
              key={slot.id}
              className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      quota.enabled ? "text-ink" : "text-muted"
                    }`}
                  >
                    {slot.label}
                  </span>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-full bg-spin-soft text-spin text-[11px] font-semibold">
                      Now
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted tabular-nums mt-0.5">
                  {slot.timeRange}
                </p>
                <p className="text-xs mt-1 tabular-nums">
                  {!quota.enabled ? (
                    <span className="text-muted">Closed on spin wheel</span>
                  ) : isFull ? (
                    <span className="text-warn font-medium">
                      0 of {quota.totalTables} tables left
                    </span>
                  ) : (
                    <span className="text-trust font-medium">
                      {quota.remainingTables} of {quota.totalTables} tables left
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {/* +/- Table Quota Stepper */}
                <div
                  className={`inline-flex items-center rounded-xl border border-line bg-canvas p-0.5 ${
                    !quota.enabled ? "opacity-45" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleStep(slot.id, quota.totalTables, -1)}
                    disabled={!quota.enabled || quota.totalTables <= 0}
                    aria-label={`Decrease ${slot.label} table quota`}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-ink hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-display font-bold text-sm tabular-nums text-ink">
                    {quota.totalTables}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStep(slot.id, quota.totalTables, 1)}
                    disabled={!quota.enabled || quota.totalTables >= 30}
                    aria-label={`Increase ${slot.label} table quota`}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-ink hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Open / Closed Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={quota.enabled}
                  aria-label={`Toggle ${slot.label} slot`}
                  onClick={() => handleToggle(slot.id, quota.enabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-spin cursor-pointer ${
                    quota.enabled ? "bg-trust" : "bg-track border border-line"
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 rounded-full bg-white transition-transform ${
                      quota.enabled ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
