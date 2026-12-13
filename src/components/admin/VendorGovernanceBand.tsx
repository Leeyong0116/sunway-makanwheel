"use client";

import React, { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import type { DietaryTag, SunwayArea, VendorDTO } from "@/lib/types";

const SUNWAY_AREAS: SunwayArea[] = [
  "Sunway Geo",
  "Bandar Sunway",
  "PJS 11",
  "Sunway Pyramid",
  "SS15",
  "Subang Jaya",
  "USJ",
];

type DietaryPreset = "none" | "halal" | "pork-free" | "vegetarian" | "halal-veg";

function mapDietaryPreset(preset: DietaryPreset): DietaryTag[] {
  switch (preset) {
    case "halal":
      return ["halal"];
    case "pork-free":
      return ["pork-free"];
    case "vegetarian":
      return ["vegetarian"];
    case "halal-veg":
      return ["halal", "vegetarian"];
    default:
      return [];
  }
}

interface VendorGovernanceBandProps {
  vendors: VendorDTO[];
  onMutated: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function VendorGovernanceBand({
  vendors,
  onMutated,
  onError,
}: VendorGovernanceBandProps) {
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyVendorId, setBusyVendorId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline create vendor fields
  const [name, setName] = useState("");
  const [area, setArea] = useState<SunwayArea>("Sunway Geo");
  const [cuisine, setCuisine] = useState("");
  const [dietaryPreset, setDietaryPreset] = useState<DietaryPreset>("halal");
  const [distanceKm, setDistanceKm] = useState("0.8");
  const [avgPriceRm, setAvgPriceRm] = useState("18");
  const [signatureDish, setSignatureDish] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const [campusLandmark, setCampusLandmark] = useState("");

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      if (areaFilter !== "all" && v.area !== areaFilter) return false;
      if (statusFilter === "active" && (!v.active || !v.approved)) return false;
      if (statusFilter === "paused" && v.active) return false;
      if (statusFilter === "pending" && v.approved) return false;
      return true;
    });
  }, [vendors, areaFilter, statusFilter]);

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !signatureDish.trim()) {
      onError("Vendor name and signature dish are required.");
      return;
    }

    const parsedDistance = Number(distanceKm);
    const parsedPrice = Number(avgPriceRm);
    if (!Number.isFinite(parsedDistance) || parsedDistance < 0.1) {
      onError("Distance must be at least 0.1 km.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 3) {
      onError("Average price must be at least RM 3.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: name.trim(),
          area,
          cuisine: cuisine.trim() || undefined,
          distanceKm: parsedDistance,
          dietaryTags: mapDietaryPreset(dietaryPreset),
          avgPriceRm: parsedPrice,
          signatureDish: signatureDish.trim(),
          offerNote: offerNote.trim() || undefined,
          campusLandmark: campusLandmark.trim() || undefined,
          active: true,
          approved: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.error ?? "Failed to create vendor.");
        return;
      }

      setName("");
      setCuisine("");
      setSignatureDish("");
      setOfferNote("");
      setCampusLandmark("");
      setDistanceKm("0.8");
      setAvgPriceRm("18");
      setShowAddForm(false);
      await onMutated(`Added vendor ${data.vendor?.name ?? name.trim()}.`);
    } catch {
      onError("Network error while creating vendor.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVendor = async (
    vendor: VendorDTO,
    patch: { active?: boolean; approved?: boolean },
    label: string
  ) => {
    setBusyVendorId(vendor.id);
    try {
      const res = await fetch(`/api/admin/vendors/${vendor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.error ?? `Failed to update ${vendor.name}.`);
        return;
      }
      await onMutated(`${label}: ${vendor.name}.`);
    } catch {
      onError("Network error while updating vendor.");
    } finally {
      setBusyVendorId(null);
    }
  };

  const handleDeleteVendor = async (vendor: VendorDTO) => {
    setBusyVendorId(vendor.id);
    try {
      const res = await fetch(`/api/admin/vendors/${vendor.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data?.error ?? `Failed to delete ${vendor.name}.`);
        return;
      }
      setConfirmDeleteId(null);
      await onMutated(`Deleted vendor ${vendor.name}.`);
    } catch {
      onError("Network error while deleting vendor.");
    } finally {
      setBusyVendorId(null);
    }
  };

  return (
    <section
      aria-label="Vendor governance"
      className="w-full min-w-0 overflow-x-hidden bg-band bg-texture-grid text-fg border-b border-hairline"
    >
      <div className="max-w-[1200px] min-w-0 mx-auto px-5 sm:px-8 py-14">
        {/* Section Header & Dropdown Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-hairline">
          <div>
            <h2 className="font-display font-semibold text-2xl sm:text-3xl tracking-tight text-fg">
              Vendor Governance
            </h2>
            <p className="mt-1.5 text-sm text-fg-muted">
              Showing {filteredVendors.length} of {vendors.length} registered
              Sunway eateries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="admin-vendor-area-filter">
              Filter by area
            </label>
            <select
              id="admin-vendor-area-filter"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="select-apple"
            >
              <option value="all">All areas</option>
              {SUNWAY_AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="admin-vendor-status-filter">
              Filter by status
            </label>
            <select
              id="admin-vendor-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select-apple"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="pending">Pending approval</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-accent text-white text-sm font-medium rounded-[4px] hover:bg-accent-hover transition-colors cursor-pointer"
            >
              {showAddForm ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Close form</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add vendor</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Full-Width Add Vendor Strip */}
        {showAddForm && (
          <form
            onSubmit={handleCreateVendor}
            className="py-6 border-b border-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div>
              <label
                htmlFor="new-vendor-name"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Eatery name
              </label>
              <input
                id="new-vendor-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kopi & Kaya Geo"
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="new-vendor-area"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Area
              </label>
              <select
                id="new-vendor-area"
                value={area}
                onChange={(e) => setArea(e.target.value as SunwayArea)}
                className="select-apple w-full"
              >
                {SUNWAY_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-vendor-cuisine"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Cuisine
              </label>
              <input
                id="new-vendor-cuisine"
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                placeholder="e.g. Malaysian Kopitiam"
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="new-vendor-dietary"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Dietary
              </label>
              <select
                id="new-vendor-dietary"
                value={dietaryPreset}
                onChange={(e) =>
                  setDietaryPreset(e.target.value as DietaryPreset)
                }
                className="select-apple w-full"
              >
                <option value="halal">Halal</option>
                <option value="pork-free">Pork-free</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="halal-veg">Halal, Vegetarian</option>
                <option value="none">Unspecified</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="new-vendor-dish"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Signature dish
              </label>
              <input
                id="new-vendor-dish"
                type="text"
                required
                value={signatureDish}
                onChange={(e) => setSignatureDish(e.target.value)}
                placeholder="e.g. Crispy Nasi Lemak Ayam"
                className="input-apple w-full"
              />
            </div>

            <div>
              <label
                htmlFor="new-vendor-price"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Avg price (RM)
              </label>
              <input
                id="new-vendor-price"
                type="number"
                min={3}
                max={200}
                step="0.5"
                required
                value={avgPriceRm}
                onChange={(e) => setAvgPriceRm(e.target.value)}
                className="input-apple w-full tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="new-vendor-distance"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Distance from Sunway (km)
              </label>
              <input
                id="new-vendor-distance"
                type="number"
                min={0.1}
                max={30}
                step="0.1"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="input-apple w-full tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="new-vendor-landmark"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Campus landmark
              </label>
              <input
                id="new-vendor-landmark"
                type="text"
                value={campusLandmark}
                onChange={(e) => setCampusLandmark(e.target.value)}
                placeholder="e.g. Beside BRT SunMed"
                className="input-apple w-full"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="new-vendor-offer"
                className="block text-xs font-medium text-fg mb-1.5"
              >
                Offer note
              </label>
              <input
                id="new-vendor-offer"
                type="text"
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                placeholder="e.g. Valid on all mains & iced drinks"
                className="input-apple w-full"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-accent text-white text-sm font-medium rounded-[4px] hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create vendor"}
              </button>
            </div>
          </form>
        )}

        {/* Full-Width Architectural Vendor Table */}
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline text-xs font-medium text-fg-muted">
                <th className="py-3.5 pr-4">Vendor</th>
                <th className="py-3.5 px-4">Area</th>
                <th className="py-3.5 px-4">Dietary</th>
                <th className="py-3.5 px-4 text-right">Avg RM</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-sm">
              {filteredVendors.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-fg-muted"
                  >
                    No vendors match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredVendors.map((vendor) => {
                  const isBusy = busyVendorId === vendor.id;
                  const statusLabel = !vendor.approved
                    ? "Pending"
                    : vendor.active
                    ? "Active"
                    : "Paused";

                  return (
                    <tr
                      key={vendor.id}
                      className="hover:bg-band-alt transition-colors"
                    >
                      <td className="py-4 pr-4 align-top">
                        <div className="flex items-start gap-3">
                          {vendor.imageUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={vendor.imageUrl}
                              alt={vendor.signatureDish}
                              loading="lazy"
                              className="w-9 h-9 object-cover border border-hairline shrink-0 bg-page"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-fg">{vendor.name}</p>
                            <p className="text-xs text-fg-muted mt-0.5">
                              {vendor.signatureDish}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap">
                        <p className="text-fg">{vendor.area}</p>
                        <p className="text-xs text-fg-muted tabular-nums mt-0.5">
                          {vendor.distanceKm} km
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top text-xs text-fg-muted">
                        {vendor.dietaryTags.length > 0
                          ? vendor.dietaryTags.join(", ")
                          : "Standard"}
                      </td>
                      <td className="py-4 px-4 align-top text-right font-medium tabular-nums whitespace-nowrap text-fg">
                        RM {vendor.avgPriceRm}
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            !vendor.approved
                              ? "text-fg-muted"
                              : vendor.active
                              ? "text-ok"
                              : "text-danger"
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-4 pl-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {!vendor.approved && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleToggleVendor(
                                  vendor,
                                  { approved: true, active: true },
                                  "Approved vendor"
                                )
                              }
                              className="px-2.5 py-1 bg-accent text-white text-xs font-medium rounded-[4px] hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-40"
                            >
                              Approve
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleToggleVendor(
                                vendor,
                                { active: !vendor.active },
                                vendor.active
                                  ? "Paused vendor"
                                  : "Activated vendor"
                              )
                            }
                            className="px-2.5 py-1 border border-hairline bg-page text-xs font-medium text-fg rounded-[4px] hover:border-accent hover:text-accent transition-colors cursor-pointer disabled:opacity-40"
                          >
                            {vendor.active ? "Pause" : "Activate"}
                          </button>

                          {confirmDeleteId === vendor.id ? (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteVendor(vendor)}
                                className="px-2.5 py-1 bg-danger text-white text-xs font-medium rounded-[4px] cursor-pointer disabled:opacity-40"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs font-medium text-fg-muted hover:text-fg cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(vendor.id)}
                              className="text-xs font-medium text-danger hover:underline cursor-pointer disabled:opacity-40"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
