"use client";

import React, { useState } from "react";
import type {
  MealSlot,
  VendorDTO,
  VendorOfferPatch,
  VendorPreset,
  VendorQuota,
} from "@/lib/types";

interface QuotaManagerProps {
  vendor: VendorDTO;
  activeSlot: MealSlot;
  onUpdateQuota: (
    slot: MealSlot,
    patch: Partial<VendorQuota>
  ) => Promise<void>;
  onApplyPreset: (preset: VendorPreset) => Promise<void>;
  onUpdateOffer: (patch: VendorOfferPatch) => Promise<boolean>;
}

const SLOTS: { id: MealSlot; label: string; hours: string }[] = [
  { id: "breakfast", label: "Breakfast", hours: "07:00–10:30" },
  { id: "lunch", label: "Lunch", hours: "11:00–14:30" },
  { id: "tea", label: "Tea", hours: "14:30–17:30" },
  { id: "dinner", label: "Dinner", hours: "17:30–21:30" },
  { id: "supper", label: "Supper", hours: "21:30–02:00" },
];

function SignatureOfferForm({
  vendor,
  onUpdateOffer,
}: {
  vendor: VendorDTO;
  onUpdateOffer: (patch: VendorOfferPatch) => Promise<boolean>;
}) {
  const [signatureDish, setSignatureDish] = useState(vendor.signatureDish);
  const [avgPriceRm, setAvgPriceRm] = useState(String(vendor.avgPriceRm));
  const [offerNote, setOfferNote] = useState(vendor.offerNote);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(avgPriceRm);
    setSaving(true);
    setSavedMsg(null);
    const ok = await onUpdateOffer({
      signatureDish: signatureDish.trim() || vendor.signatureDish,
      avgPriceRm:
        Number.isFinite(parsedPrice) && parsedPrice >= 3
          ? parsedPrice
          : vendor.avgPriceRm,
      offerNote: offerNote.trim() || vendor.offerNote,
    });
    setSaving(false);
    setSavedMsg(ok ? "Offer saved and synced live." : "Failed to save offer.");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-9 pt-8 border-t border-ds-hairline-dark"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-5">
        <div>
          <h3 className="font-display font-light display-thin text-xl sm:text-2xl text-ds-on-dark">
            Signature offer
          </h3>
          <p className="text-xs text-ds-shade-40 mt-1">
            Displayed to students on the spin landing sheet and booking pass.
          </p>
        </div>
        {savedMsg && (
          <p role="status" className="text-xs font-medium text-ds-aloe-10">
            {savedMsg}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.2fr_120px_1.5fr_auto] gap-3 items-end">
        <div>
          <label
            htmlFor="vendor-offer-dish"
            className="block text-xs text-ds-shade-40 mb-1.5"
          >
            Signature dish
          </label>
          <input
            id="vendor-offer-dish"
            type="text"
            value={signatureDish}
            onChange={(e) => {
              setSignatureDish(e.target.value);
              if (savedMsg) setSavedMsg(null);
            }}
            className="input-dark w-full h-10"
          />
        </div>

        <div>
          <label
            htmlFor="vendor-offer-price"
            className="block text-xs text-ds-shade-40 mb-1.5"
          >
            Avg price (RM)
          </label>
          <input
            id="vendor-offer-price"
            type="number"
            min={3}
            max={200}
            step="0.5"
            value={avgPriceRm}
            onChange={(e) => {
              setAvgPriceRm(e.target.value);
              if (savedMsg) setSavedMsg(null);
            }}
            className="input-dark w-full h-10 tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="vendor-offer-note"
            className="block text-xs text-ds-shade-40 mb-1.5"
          >
            Offer note
          </label>
          <input
            id="vendor-offer-note"
            type="text"
            value={offerNote}
            onChange={(e) => {
              setOfferNote(e.target.value);
              if (savedMsg) setSavedMsg(null);
            }}
            className="input-dark w-full h-10"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 rounded-[2px] bg-ds-aloe-10 hover:bg-ds-pistachio-10 text-ds-ink text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer shrink-0"
        >
          {saving ? "Saving..." : "Save offer"}
        </button>
      </div>
    </form>
  );
}

export function QuotaManager({
  vendor,
  activeSlot,
  onUpdateQuota,
  onApplyPreset,
  onUpdateOffer,
}: QuotaManagerProps) {
  const [presetValue, setPresetValue] = useState("");
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<MealSlot | null>(null);

  const handlePresetChange = async (value: string) => {
    if (!value) return;
    const preset = value as VendorPreset;
    setPresetValue("");
    setPresetNotice(null);
    await onApplyPreset(preset);
    if (preset === "boost-offpeak") {
      setPresetNotice(
        "Applied Boost quiet hours: Tea and Supper opened at 12 seats (20% max)."
      );
    } else if (preset === "cap-lunch") {
      setPresetNotice(
        "Applied Cap lunch rush: Lunch limited to 3 seats (10% max)."
      );
    } else {
      setPresetNotice(
        "Applied Pause all: all 5 meal slots closed on the wheel."
      );
    }
  };

  const handleStep = async (
    slot: MealSlot,
    currentTotal: number,
    delta: number
  ) => {
    const nextTotal = Math.max(0, Math.min(50, currentTotal + delta));
    setBusySlot(slot);
    setPresetNotice(null);
    await onUpdateQuota(slot, { totalTables: nextTotal });
    setBusySlot(null);
  };

  const handleToggle = async (slot: MealSlot, currentEnabled: boolean) => {
    setBusySlot(slot);
    setPresetNotice(null);
    await onUpdateQuota(slot, { enabled: !currentEnabled });
    setBusySlot(null);
  };

  return (
    <section
      aria-label="Meal slot quotas and signature offer"
      className="w-full min-w-0 overflow-x-hidden bg-ds-canvas-night-elevated text-ds-on-dark"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-light display-thin text-2xl sm:text-3xl text-ds-on-dark leading-tight">
              Meal slot quotas
            </h2>
            <p className="mt-1 text-sm text-ds-shade-40">
              Toggle slots or adjust table caps. Updates reflect on the Student
              Spin Wheel immediately.
            </p>
          </div>

          <div className="shrink-0">
            <label htmlFor="vendor-preset-select" className="sr-only">
              Apply smart margin preset
            </label>
            <select
              id="vendor-preset-select"
              value={presetValue}
              onChange={(e) => void handlePresetChange(e.target.value)}
              className="select-dark min-w-[210px]"
            >
              <option value="">Apply preset...</option>
              <option value="boost-offpeak">Boost quiet hours</option>
              <option value="cap-lunch">Cap lunch rush</option>
              <option value="pause-all">Pause all</option>
            </select>
          </div>
        </div>

        {presetNotice && (
          <p
            role="status"
            className="mt-5 py-2.5 px-3.5 border border-ds-hairline-dark bg-ds-surface-elevated-dark/60 text-xs sm:text-sm font-medium text-ds-aloe-10"
          >
            {presetNotice}
          </p>
        )}

        <div className="mt-6 w-full max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[620px]">
            <thead>
              <tr className="border-y border-ds-hairline-dark text-xs font-medium text-ds-shade-40">
                <th className="py-3 pr-4">Meal slot</th>
                <th className="py-3 px-4">Hours</th>
                <th className="py-3 px-4">Max discount</th>
                <th className="py-3 px-4">Remaining</th>
                <th className="py-3 px-4">Seat quota</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-hairline-dark text-sm">
              {SLOTS.map((slot) => {
                const quota = vendor.quotas[slot.id];
                const isCurrent = slot.id === activeSlot;
                const isBusy = busySlot === slot.id;

                return (
                  <tr
                    key={slot.id}
                    className="hover:bg-ds-surface-elevated-dark/45 transition-colors"
                  >
                    <td className="py-3.5 pr-4 font-medium text-ds-on-dark">
                      {slot.label}
                      {isCurrent && (
                        <span className="ml-2 text-xs font-medium text-ds-aloe-10">
                          Now
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 tabular-nums text-ds-shade-40">
                      {slot.hours}
                    </td>

                    <td className="py-3.5 px-4 tabular-nums text-ds-on-dark">
                      {quota.maxDiscount}%
                    </td>

                    <td className="py-3.5 px-4 tabular-nums">
                      <span
                        className={
                          !quota.enabled
                            ? "text-ds-shade-50"
                            : quota.remainingTables === 0
                            ? "text-danger font-medium"
                            : "text-ds-aloe-10 font-medium"
                        }
                      >
                        {quota.enabled
                          ? `${quota.remainingTables} left`
                          : "Paused"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            isBusy || !quota.enabled || quota.totalTables <= 0
                          }
                          onClick={() =>
                            void handleStep(slot.id, quota.totalTables, -1)
                          }
                          aria-label={`Decrease ${slot.label} seats`}
                          className="w-7 h-7 rounded-[2px] border border-ds-hairline-dark text-ds-on-dark hover:border-ds-aloe-10 hover:text-ds-aloe-10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-7 text-center font-display font-medium tabular-nums text-ds-on-dark">
                          {quota.totalTables}
                        </span>
                        <button
                          type="button"
                          disabled={
                            isBusy || !quota.enabled || quota.totalTables >= 50
                          }
                          onClick={() =>
                            void handleStep(slot.id, quota.totalTables, 1)
                          }
                          aria-label={`Increase ${slot.label} seats`}
                          className="w-7 h-7 rounded-[2px] border border-ds-hairline-dark text-ds-on-dark hover:border-ds-aloe-10 hover:text-ds-aloe-10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 pl-4 text-right">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={quota.enabled}
                        disabled={isBusy}
                        onClick={() => void handleToggle(slot.id, quota.enabled)}
                        className={`h-8 px-3.5 rounded-[2px] text-xs font-medium transition-colors cursor-pointer ${
                          quota.enabled
                            ? "bg-ds-aloe-10 text-ds-ink hover:bg-ds-pistachio-10"
                            : "border border-ds-hairline-dark text-ds-shade-40 hover:text-ds-on-dark hover:border-ds-link-cool-1"
                        }`}
                      >
                        {quota.enabled ? "Open" : "Closed"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <SignatureOfferForm
          key={vendor.id}
          vendor={vendor}
          onUpdateOffer={onUpdateOffer}
        />
      </div>
    </section>
  );
}
