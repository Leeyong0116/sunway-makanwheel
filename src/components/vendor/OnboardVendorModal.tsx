"use client";

import React, { useEffect, useState } from "react";
import { X, Store } from "lucide-react";
import type { DietaryTag, NewVendorInput, SunwayArea, Vendor } from "@/lib/types";

interface OnboardVendorModalProps {
  open: boolean;
  onClose: () => void;
  onAddVendor: (input: NewVendorInput) => Vendor;
}

const SUNWAY_AREAS: SunwayArea[] = [
  "Sunway Geo",
  "Bandar Sunway",
  "PJS 11",
  "Sunway Pyramid",
  "SS15",
  "Subang Jaya",
  "USJ",
];

const DISTANCE_OPTIONS: { label: string; km: number }[] = [
  { label: "Walk (0.6 km)", km: 0.6 },
  { label: "Grab (2.8 km)", km: 2.8 },
  { label: "Explore (7.5 km)", km: 7.5 },
];

const DIETARY_OPTIONS: { id: DietaryTag; label: string }[] = [
  { id: "halal", label: "Halal" },
  { id: "pork-free", label: "Pork-free" },
  { id: "vegetarian", label: "Vegetarian" },
];

export function OnboardVendorModal({
  open,
  onClose,
  onAddVendor,
}: OnboardVendorModalProps) {
  const [name, setName] = useState("");
  const [area, setArea] = useState<SunwayArea>("Sunway Geo");
  const [distanceKm, setDistanceKm] = useState<number>(0.6);
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>(["halal"]);
  const [signatureDish, setSignatureDish] = useState("");
  const [avgPriceRm, setAvgPriceRm] = useState("15");
  const [offerNote, setOfferNote] = useState("");
  const [campusLandmark, setCampusLandmark] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleDietary = (tag: DietaryTag) => {
    setDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanDish = signatureDish.trim();
    const parsedPrice = Number(avgPriceRm);

    if (!cleanName || !cleanDish) {
      setError("Enter your shop name and signature dish to publish.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 5) {
      setError("Enter an average price of at least RM 5.");
      return;
    }

    onAddVendor({
      name: cleanName,
      area,
      distanceKm,
      dietaryTags,
      avgPriceRm: parsedPrice,
      signatureDish: cleanDish,
      offerNote: offerNote.trim() || undefined,
      campusLandmark: campusLandmark.trim() || undefined,
    });

    setName("");
    setSignatureDish("");
    setAvgPriceRm("15");
    setOfferNote("");
    setCampusLandmark("");
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add your shop to SpinEat Sunway"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-line p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-spin-soft text-spin flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display font-bold text-lg text-ink leading-tight">
                Add your shop
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Go live on the Sunway Student Spin Wheel right away.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-track cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="onboard-name"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Shop name
              </label>
              <input
                id="onboard-name"
                type="text"
                placeholder="e.g. Kopi & Kaya SS15"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
              />
            </div>

            <div>
              <label
                htmlFor="onboard-area"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Sunway area
              </label>
              <select
                id="onboard-area"
                value={area}
                onChange={(e) => setArea(e.target.value as SunwayArea)}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin cursor-pointer"
              >
                {SUNWAY_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
            <div>
              <label
                htmlFor="onboard-dish"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Signature dish
              </label>
              <input
                id="onboard-dish"
                type="text"
                placeholder="e.g. Salted Egg Butter Chicken"
                value={signatureDish}
                onChange={(e) => {
                  setSignatureDish(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
              />
            </div>

            <div>
              <label
                htmlFor="onboard-price"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Avg price (RM)
              </label>
              <input
                id="onboard-price"
                type="number"
                min={5}
                max={120}
                step="0.5"
                value={avgPriceRm}
                onChange={(e) => {
                  setAvgPriceRm(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm font-semibold tabular-nums text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
              />
            </div>
          </div>

          {/* Distance Ring */}
          <div>
            <span className="block text-xs font-semibold text-ink mb-1.5">
              Distance from Sunway campus
            </span>
            <div className="grid grid-cols-3 gap-2">
              {DISTANCE_OPTIONS.map((opt) => {
                const selected = distanceKm === opt.km;
                return (
                  <button
                    key={opt.km}
                    type="button"
                    onClick={() => setDistanceKm(opt.km)}
                    className={`h-9 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? "bg-ink text-white border-ink"
                        : "bg-canvas text-ink border-line hover:bg-track"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Tags */}
          <div>
            <span className="block text-xs font-semibold text-ink mb-1.5">
              Dietary tags
            </span>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((tag) => {
                const active = dietaryTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleDietary(tag.id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-trust-soft text-trust border-trust/30"
                        : "bg-canvas text-muted border-line hover:text-ink"
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="onboard-offer"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Offer note
              </label>
              <input
                id="onboard-offer"
                type="text"
                placeholder="Valid on all mains + drinks"
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
              />
            </div>

            <div>
              <label
                htmlFor="onboard-landmark"
                className="block text-xs font-semibold text-ink mb-1"
              >
                Campus landmark
              </label>
              <input
                id="onboard-landmark"
                type="text"
                placeholder="4 min walk from Sunway Uni"
                value={campusLandmark}
                onChange={(e) => setCampusLandmark(e.target.value)}
                className="w-full h-10 rounded-xl bg-canvas border border-line px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-spin"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-spin bg-spin-soft border border-spin/25 rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-line bg-surface hover:bg-track text-ink text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-spin hover:bg-spin-hover text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Publish to Spin Wheel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
