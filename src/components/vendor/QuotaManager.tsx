"use client";

import React, { useState } from "react";
import {
  Minus,
  Plus,
  ChevronDown,
  Sparkles,
  Shield,
  PauseCircle,
  Check,
} from "lucide-react";
import type {
  MealSlot,
  Vendor,
  VendorOfferPatch,
  VendorPreset,
  VendorQuota,
} from "@/lib/types";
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
  onApplyPreset: (vendorId: string, preset: VendorPreset) => void;
  onUpdateOffer: (vendorId: string, patch: VendorOfferPatch) => void;
}

function VendorOfferEditor({
  vendor,
  onUpdateOffer,
}: {
  vendor: Vendor;
  onUpdateOffer: (vendorId: string, patch: VendorOfferPatch) => void;
}) {
  const [signatureDish, setSignatureDish] = useState(vendor.signatureDish);
  const [avgPriceRm, setAvgPriceRm] = useState(String(vendor.avgPriceRm));
  const [offerNote, setOfferNote] = useState(vendor.offerNote);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(avgPriceRm);
    onUpdateOffer(vendor.id, {
      signatureDish: signatureDish.trim() || vendor.signatureDish,
      avgPriceRm:
        Number.isFinite(parsedPrice) && parsedPrice >= 5
          ? parsedPrice
          : vendor.avgPriceRm,
      offerNote: offerNote.trim() || vendor.offerNote,
    });
    setSaved(true);
  };

  return (
    <form
      onSubmit={handleSave}
      className="mt-5 pt-4 border-t border-line space-y-3"
    >
      <div>
        <h3 className="font-display font-bold text-base text-ink">
          Signature offer
        </h3>
        <p className="text-xs text-muted mt-0.5">
          Shown on the student spin result and commitment sheet.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_92px] gap-2.5">
        <div>
          <label
            htmlFor="offer-dish"
            className="block text-xs font-medium text-muted mb-1"
          >
            Signature dish
          </label>
          <input
            id="offer-dish"
            type="text"
            value={signatureDish}
            onChange={(e) => {
              setSignatureDish(e.target.value);
              if (saved) setSaved(false);
            }}
            className="w-full h-9 rounded-xl bg-canvas border border-line px-3 text-xs font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
          />
        </div>

        <div>
          <label
            htmlFor="offer-price"
            className="block text-xs font-medium text-muted mb-1"
          >
            Price (RM)
          </label>
          <input
            id="offer-price"
            type="number"
            min={5}
            max={120}
            step="0.5"
            value={avgPriceRm}
            onChange={(e) => {
              setAvgPriceRm(e.target.value);
              if (saved) setSaved(false);
            }}
            className="w-full h-9 rounded-xl bg-canvas border border-line px-3 text-xs font-semibold tabular-nums text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="offer-note"
          className="block text-xs font-medium text-muted mb-1"
        >
          Offer note
        </label>
        <input
          id="offer-note"
          type="text"
          value={offerNote}
          onChange={(e) => {
            setOfferNote(e.target.value);
            if (saved) setSaved(false);
          }}
          className="w-full h-9 rounded-xl bg-canvas border border-line px-3 text-xs font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        {saved ? (
          <span
            role="status"
            className="inline-flex items-center gap-1 text-xs font-semibold text-trust"
          >
            <Check className="w-3.5 h-3.5" />
            Offer saved
          </span>
        ) : (
          <span className="text-xs text-muted">Syncs immediately to /</span>
        )}
        <button
          type="submit"
          className="h-9 px-3.5 rounded-xl bg-ink hover:bg-ink/90 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Save offer
        </button>
      </div>
    </form>
  );
}

export function QuotaManager({
  vendors,
  selectedVendorId,
  onSelectVendor,
  activeMealSlot,
  onUpdateQuota,
  onApplyPreset,
  onUpdateOffer,
}: QuotaManagerProps) {
  const [presetMessage, setPresetMessage] = useState<string | null>(null);

  const managedVendor =
    selectedVendorId === "all"
      ? vendors[0]
      : vendors.find((v) => v.id === selectedVendorId) ?? vendors[0];

  if (!managedVendor) return null;

  const handleToggle = (slot: MealSlot, currentEnabled: boolean) => {
    setPresetMessage(null);
    onUpdateQuota(managedVendor.id, slot, { enabled: !currentEnabled });
  };

  const handleStep = (slot: MealSlot, currentTotal: number, delta: number) => {
    setPresetMessage(null);
    const nextTotal = Math.max(0, Math.min(30, currentTotal + delta));
    onUpdateQuota(managedVendor.id, slot, { totalTables: nextTotal });
  };

  const handlePreset = (preset: VendorPreset) => {
    onApplyPreset(managedVendor.id, preset);
    if (preset === "boost-offpeak") {
      setPresetMessage("Quiet hours boosted: Tea & Supper opened at 12 tables (20% off).");
    } else if (preset === "cap-lunch") {
      setPresetMessage("Lunch rush capped: 3 tables at up to 10% off.");
    } else {
      setPresetMessage("All 5 meal slots paused on the student wheel.");
    }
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
          Control margins in one tap. Changes update the student wheel live.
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
              onChange={(e) => {
                setPresetMessage(null);
                onSelectVendor(e.target.value);
              }}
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

      {/* Smart Margin Presets */}
      <div className="mt-3.5">
        <p className="text-xs font-medium text-muted mb-2">
          Smart margin presets
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handlePreset("boost-offpeak")}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-line bg-canvas hover:bg-trust-soft hover:border-trust/30 hover:text-trust text-ink text-xs font-semibold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Boost quiet hours</span>
          </button>
          <button
            type="button"
            onClick={() => handlePreset("cap-lunch")}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-line bg-canvas hover:bg-warn-soft hover:border-warn/30 hover:text-warn text-ink text-xs font-semibold transition-colors cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>Cap lunch rush</span>
          </button>
          <button
            type="button"
            onClick={() => handlePreset("pause-all")}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-line bg-canvas hover:bg-spin-soft hover:border-spin/30 hover:text-spin text-ink text-xs font-semibold transition-colors cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Pause all</span>
          </button>
        </div>

        {presetMessage && (
          <p
            role="status"
            className="mt-2 text-xs text-ink bg-canvas border border-line rounded-xl px-3 py-2"
          >
            {presetMessage}
          </p>
        )}
      </div>

      {/* 5 Meal Slot Toggles & Table Quotas */}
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
                <div className="flex flex-wrap items-center gap-1.5">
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
                  {quota.enabled && (
                    <span className="px-1.5 py-0.5 rounded-md bg-track text-muted text-[10px] font-semibold tabular-nums">
                      Max {quota.maxDiscount}%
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

      {/* Inline Signature Offer Editor */}
      <VendorOfferEditor
        key={managedVendor.id}
        vendor={managedVendor}
        onUpdateOffer={onUpdateOffer}
      />
    </section>
  );
}
