"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  MapPin,
  Minus,
  Plus,
  SlidersHorizontal,
  User,
  Users,
} from "lucide-react";
import { MEAL_SLOTS, useSpinEat } from "@/lib/store";
import type { BudgetTier, DietaryTag, DistanceRing } from "@/lib/types";

const DIETARY_OPTIONS: { id: DietaryTag; label: string }[] = [
  { id: "halal", label: "Halal only" },
  { id: "pork-free", label: "Pork-free" },
  { id: "vegetarian", label: "Vegetarian" },
];

const BUDGET_OPTIONS: { id: BudgetTier; label: string }[] = [
  { id: "any", label: "Any budget" },
  { id: "under-15", label: "Under RM15" },
  { id: "15-30", label: "RM15–30" },
];

const DISTANCE_OPTIONS: { id: DistanceRing; label: string; range: string }[] = [
  { id: 1.5, label: "Walk", range: "1.5 km" },
  { id: 5, label: "Grab", range: "5 km" },
  { id: 15, label: "Explore", range: "15 km" },
];

const SQUAD_CODES: Record<string, string> = {
  breakfast: "SUN-B09",
  lunch: "SUN-L24",
  tea: "SUN-T15",
  dinner: "SUN-D88",
  supper: "SUN-S42",
};

export function ModeAndFiltersBar() {
  const {
    activeMealSlot,
    setActiveMealSlot,
    filters,
    updateFilters,
    sessions,
    bookings,
    eligibleVendors,
  } = useSpinEat();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [copiedSquad, setCopiedSquad] = useState(false);

  const activeSlotMeta =
    MEAL_SLOTS.find((s) => s.id === activeMealSlot) ?? MEAL_SLOTS[1];

  const squadCode = `${SQUAD_CODES[activeMealSlot] ?? "SUN-101"}${filters.partySize}`;
  const squadLink = `spineat.my/squad/${squadCode}`;

  const activeFilterCount =
    filters.dietary.length +
    (filters.budget !== "any" ? 1 : 0) +
    (filters.maxDistanceKm !== 5 ? 1 : 0);

  const toggleDietary = (tag: DietaryTag) => {
    const exists = filters.dietary.includes(tag);
    const next = exists
      ? filters.dietary.filter((t) => t !== tag)
      : [...filters.dietary, tag];
    updateFilters({ dietary: next });
  };

  const handleCopySquadLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${squadLink}`);
    } catch {
      // Fallback for non-secure contexts
    }
    setCopiedSquad(true);
    window.setTimeout(() => setCopiedSquad(false), 2000);
  };

  return (
    <section aria-label="Meal slot and filters" className="space-y-3">
      {/* Meal Slot Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar">
        {MEAL_SLOTS.map((slot) => {
          const isActive = slot.id === activeMealSlot;
          const slotSession = sessions[slot.id];
          const hasActiveBooking = bookings.some(
            (b) => b.mealSlot === slot.id && b.status === "active"
          );

          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => setActiveMealSlot(slot.id)}
              aria-pressed={isActive}
              className={`relative shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? "bg-ink text-white"
                  : "bg-surface text-muted border border-line hover:text-ink"
              }`}
            >
              <span>{slot.shortLabel}</span>
              {hasActiveBooking && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? "bg-spin" : "bg-trust"
                  }`}
                  aria-label="Active booking"
                />
              )}
              {!hasActiveBooking && slotSession?.lockedOut && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-muted/50"
                  aria-label="Slot closed"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Mode & Filter Summary Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink leading-tight">
            {activeSlotMeta.label}
          </p>
          <p className="text-xs text-muted tabular-nums">
            {activeSlotMeta.timeRange}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Solo / Squad Toggle */}
          <div
            role="group"
            aria-label="Dining mode"
            className="inline-flex items-center p-0.5 rounded-full bg-track border border-line/80"
          >
            <button
              type="button"
              onClick={() => updateFilters({ mode: "solo", partySize: 1 })}
              aria-pressed={filters.mode === "solo"}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filters.mode === "solo"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Solo</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateFilters({
                  mode: "squad",
                  partySize: filters.partySize < 2 ? 3 : filters.partySize,
                })
              }
              aria-pressed={filters.mode === "squad"}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filters.mode === "squad"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Squad</span>
            </button>
          </div>

          {/* Filter Drawer Toggle */}
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              filtersOpen || activeFilterCount > 0
                ? "bg-surface border-ink text-ink"
                : "bg-surface border-line text-muted hover:text-ink"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-ink text-white text-[10px] font-bold tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Squad Room Strip */}
      {filters.mode === "squad" && (
        <div className="rounded-2xl bg-surface border border-line p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-ink">Table size</span>
            <div className="inline-flex items-center gap-1 rounded-full bg-track p-0.5 border border-line/70">
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    partySize: Math.max(2, filters.partySize - 1),
                  })
                }
                disabled={filters.partySize <= 2}
                aria-label="Decrease squad size"
                className="w-6 h-6 rounded-full bg-surface text-ink flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-7 text-center font-display font-bold text-sm tabular-nums text-ink">
                {filters.partySize}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    partySize: Math.min(6, filters.partySize + 1),
                  })
                }
                disabled={filters.partySize >= 6}
                aria-label="Increase squad size"
                className="w-6 h-6 rounded-full bg-surface text-ink flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted font-medium tabular-nums">
              Room <strong className="text-ink font-semibold">{squadCode}</strong>
            </span>
            <button
              type="button"
              onClick={handleCopySquadLink}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-track hover:bg-line/70 text-xs font-semibold text-ink transition-colors cursor-pointer"
            >
              {copiedSquad ? (
                <>
                  <Check className="w-3 h-3 text-trust" />
                  <span className="text-trust">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Quick Compact Filter Pills (Always 1-tap visible) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {DIETARY_OPTIONS.map((opt) => {
          const active = filters.dietary.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggleDietary(opt.id)}
              aria-pressed={active}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? "bg-trust-soft text-trust border-trust/30 font-semibold"
                  : "bg-surface text-muted border-line hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          );
        })}

        {/* Active Distance Ring Pill */}
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-surface text-ink border border-line hover:border-ink/40 transition-colors cursor-pointer"
        >
          <MapPin className="w-3 h-3 text-muted" />
          <span>
            {DISTANCE_OPTIONS.find((d) => d.id === filters.maxDistanceKm)?.label}{" "}
            {DISTANCE_OPTIONS.find((d) => d.id === filters.maxDistanceKm)?.range}
          </span>
        </button>

        {filters.budget !== "any" && (
          <button
            type="button"
            onClick={() => updateFilters({ budget: "any" })}
            className="px-2.5 py-1 rounded-full text-xs font-semibold bg-ink text-white cursor-pointer"
          >
            {BUDGET_OPTIONS.find((b) => b.id === filters.budget)?.label} ×
          </button>
        )}
      </div>

      {/* Expanded Budget & Distance Ring Controls */}
      {filtersOpen && (
        <div className="rounded-2xl bg-surface border border-line p-3.5 space-y-3.5">
          <div>
            <p className="text-xs font-semibold text-ink mb-2">
              Sunway distance ring
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {DISTANCE_OPTIONS.map((ring) => {
                const active = filters.maxDistanceKm === ring.id;
                return (
                  <button
                    key={ring.id}
                    type="button"
                    onClick={() => updateFilters({ maxDistanceKm: ring.id })}
                    aria-pressed={active}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? "bg-ink text-white border-ink"
                        : "bg-canvas text-ink border-line hover:border-ink/30"
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {ring.label}
                    </span>
                    <span
                      className={`block text-[11px] tabular-nums ${
                        active ? "text-white/80" : "text-muted"
                      }`}
                    >
                      Up to {ring.range}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink mb-2">Budget per pax</p>
            <div className="grid grid-cols-3 gap-1.5">
              {BUDGET_OPTIONS.map((opt) => {
                const active = filters.budget === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateFilters({ budget: opt.id })}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-ink text-white border-ink"
                        : "bg-canvas text-muted border-line hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-line/70">
            <span className="text-xs text-muted">
              <strong className="text-ink tabular-nums">
                {eligibleVendors.length}
              </strong>{" "}
              Sunway spots ready
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    dietary: [],
                    budget: "any",
                    maxDistanceKm: 5,
                  })
                }
                className="text-xs font-semibold text-spin hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
