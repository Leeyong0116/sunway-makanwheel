"use client";

import React from "react";
import type {
  BudgetTier,
  DietaryTag,
  DistanceRing,
  MealSlot,
  SpinFilters,
} from "@/lib/types";

export interface ModeAndFiltersBarProps {
  mealSlot: MealSlot;
  onMealSlotChange: (slot: MealSlot) => void;
  filters: SpinFilters;
  onFiltersChange: (next: SpinFilters) => void;
  disabled?: boolean;
}

export const MEAL_SLOT_OPTIONS: {
  id: MealSlot;
  label: string;
  timeRange: string;
}[] = [
  { id: "breakfast", label: "Breakfast", timeRange: "07:00–10:30" },
  { id: "lunch", label: "Lunch", timeRange: "11:00–14:30" },
  { id: "tea", label: "Tea", timeRange: "14:30–17:30" },
  { id: "dinner", label: "Dinner", timeRange: "17:30–21:30" },
  { id: "supper", label: "Supper", timeRange: "21:30–02:00" },
];

export function ModeAndFiltersBar({
  mealSlot,
  onMealSlotChange,
  filters,
  onFiltersChange,
  disabled = false,
}: ModeAndFiltersBarProps) {
  const currentDietary = filters.dietary[0] ?? "any";

  return (
    <section
      aria-label="Meal slot and dining filters"
      className="w-full bg-ds-canvas-night-elevated border-b border-ds-hairline-dark"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-3">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {/* Meal Slot */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted">Meal slot</span>
            <select
              aria-label="Meal slot"
              value={mealSlot}
              disabled={disabled}
              onChange={(e) => onMealSlotChange(e.target.value as MealSlot)}
              className="select-dark w-full"
            >
              {MEAL_SLOT_OPTIONS.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.label} ({slot.timeRange})
                </option>
              ))}
            </select>
          </label>

          {/* Party Size (Solo / Squad) */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted">Party size</span>
            <select
              aria-label="Party size"
              value={String(filters.partySize)}
              disabled={disabled}
              onChange={(e) => {
                const size = Number(e.target.value);
                onFiltersChange({
                  ...filters,
                  partySize: size,
                  mode: size === 1 ? "solo" : "squad",
                });
              }}
              className="select-dark w-full"
            >
              <option value="1">Solo (1)</option>
              <option value="2">Squad (2)</option>
              <option value="3">Squad (3)</option>
              <option value="4">Squad (4)</option>
              <option value="5">Squad (5)</option>
              <option value="6">Squad (6)</option>
            </select>
          </label>

          {/* Dietary */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted">Dietary</span>
            <select
              aria-label="Dietary preference"
              value={currentDietary}
              disabled={disabled}
              onChange={(e) => {
                const val = e.target.value;
                onFiltersChange({
                  ...filters,
                  dietary: val === "any" ? [] : [val as DietaryTag],
                });
              }}
              className="select-dark w-full"
            >
              <option value="any">Any diet</option>
              <option value="halal">Halal only</option>
              <option value="pork-free">Pork-free</option>
              <option value="vegetarian">Vegetarian</option>
            </select>
          </label>

          {/* Distance Ring */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted">Distance</span>
            <select
              aria-label="Sunway distance ring"
              value={String(filters.maxDistanceKm)}
              disabled={disabled}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  maxDistanceKm: Number(e.target.value) as DistanceRing,
                })
              }
              className="select-dark w-full"
            >
              <option value="1.5">Walk ≤1.5 km</option>
              <option value="5">Grab ≤5 km</option>
              <option value="15">Explore ≤15 km</option>
            </select>
          </label>

          {/* Budget */}
          <label className="flex flex-col gap-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-muted">Budget</span>
            <select
              aria-label="Budget per person"
              value={filters.budget}
              disabled={disabled}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  budget: e.target.value as BudgetTier,
                })
              }
              className="select-dark w-full"
            >
              <option value="any">Any budget</option>
              <option value="under-15">≤ RM15</option>
              <option value="15-30">RM15–30</option>
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
