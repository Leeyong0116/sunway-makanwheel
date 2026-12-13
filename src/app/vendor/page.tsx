"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  Booking,
  MealSlot,
  VendorDashboardResponse,
  VendorOfferPatch,
  VendorPreset,
  VendorQuota,
} from "@/lib/types";
import { VendorHeader } from "@/components/vendor/VendorHeader";
import { CheckInPanel } from "@/components/vendor/CheckInPanel";
import { BookingQueue } from "@/components/vendor/BookingQueue";
import { QuotaManager } from "@/components/vendor/QuotaManager";

export default function VendorPortalPage() {
  const [data, setData] = useState<VendorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<"unauth" | "forbidden" | null>(
    null
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedVendorId, setSelectedVendorId] = useState<string | undefined>(
    undefined
  );
  const [selectedSlot, setSelectedSlot] = useState<MealSlot | undefined>(
    undefined
  );

  const fetchDashboard = useCallback(
    async (vendorId?: string, slot?: MealSlot) => {
      try {
        const params = new URLSearchParams();
        if (vendorId) params.set("vendorId", vendorId);
        if (slot) params.set("slot", slot);
        const query = params.toString();
        const res = await fetch(
          `/api/vendor/dashboard${query ? `?${query}` : ""}`,
          { cache: "no-store" }
        );

        if (res.status === 401) {
          setAuthError("unauth");
          setData(null);
          setLoading(false);
          return;
        }
        if (res.status === 403) {
          setAuthError("forbidden");
          setData(null);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setLoadError(body.error ?? "Failed to load vendor portal.");
          setLoading(false);
          return;
        }

        const payload = (await res.json()) as VendorDashboardResponse;
        setAuthError(null);
        setLoadError(null);
        setData(payload);
        setLoading(false);
      } catch {
        setLoadError("Network error while loading vendor portal.");
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchDashboard(selectedVendorId, selectedSlot);
    };
    void load();
    return () => {
      active = false;
    };
  }, [fetchDashboard, selectedVendorId, selectedSlot]);

  const handleSelectVendor = (vendorId: string) => {
    setSelectedVendorId(vendorId);
  };

  const handleSelectSlot = (slot: MealSlot) => {
    setSelectedSlot(slot);
  };

  const handleCheckIn = async (
    codeOrToken: string
  ): Promise<{ ok: boolean; booking?: Booking; error?: string }> => {
    try {
      const res = await fetch("/api/vendor/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codeOrToken,
          vendorId: data?.vendor.id,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        booking?: Booking;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, error: body.error ?? "Check-in failed." };
      }
      await fetchDashboard(data?.vendor.id, selectedSlot ?? data?.activeSlot);
      return { ok: true, booking: body.booking };
    } catch {
      return { ok: false, error: "Network error during check-in." };
    }
  };

  const handleMarkNoShow = async (
    bookingId: string
  ): Promise<{ ok: boolean; booking?: Booking; error?: string }> => {
    try {
      const res = await fetch("/api/vendor/noshow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        booking?: Booking;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, error: body.error ?? "Failed to mark no-show." };
      }
      await fetchDashboard(data?.vendor.id, selectedSlot ?? data?.activeSlot);
      return { ok: true, booking: body.booking };
    } catch {
      return { ok: false, error: "Network error while marking no-show." };
    }
  };

  const handleUndoNoShow = async (
    bookingId: string
  ): Promise<{ ok: boolean; booking?: Booking; error?: string }> => {
    try {
      const res = await fetch("/api/vendor/undo-noshow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        booking?: Booking;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, error: body.error ?? "Failed to undo no-show." };
      }
      await fetchDashboard(data?.vendor.id, selectedSlot ?? data?.activeSlot);
      return { ok: true, booking: body.booking };
    } catch {
      return { ok: false, error: "Network error while undoing no-show." };
    }
  };

  const handleUpdateQuota = async (
    slot: MealSlot,
    patch: Partial<VendorQuota>
  ) => {
    if (!data) return;
    await fetch("/api/vendor/quotas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: data.vendor.id,
        mealSlot: slot,
        ...patch,
      }),
    });
    await fetchDashboard(data.vendor.id, selectedSlot ?? data.activeSlot);
  };

  const handleApplyPreset = async (preset: VendorPreset) => {
    if (!data) return;
    await fetch("/api/vendor/preset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: data.vendor.id,
        preset,
      }),
    });
    await fetchDashboard(data.vendor.id, selectedSlot ?? data.activeSlot);
  };

  const handleUpdateOffer = async (patch: VendorOfferPatch): Promise<boolean> => {
    if (!data) return false;
    const res = await fetch("/api/vendor/offer", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: data.vendor.id,
        ...patch,
      }),
    });
    if (!res.ok) return false;
    await fetchDashboard(data.vendor.id, selectedSlot ?? data.activeSlot);
    return true;
  };

  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-3.5rem)] bg-page text-fg flex items-center justify-center px-5">
        <p className="font-display font-semibold text-lg text-fg-muted">
          Loading vendor counter...
        </p>
      </div>
    );
  }

  if (authError === "unauth") {
    return (
      <div className="w-full min-h-[calc(100vh-3.5rem)] bg-page text-fg flex items-center">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16">
          <h1 className="font-display font-semibold tracking-tight text-3xl sm:text-5xl text-fg">
            Vendor sign-in required
          </h1>
          <p className="mt-3 text-sm text-fg-muted max-w-md">
            Sign in with a partner vendor or admin account to manage live
            check-ins and meal slot quotas.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center h-11 px-6 rounded-[4px] bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/"
              className="inline-flex items-center h-11 px-6 rounded-[4px] border border-hairline bg-band hover:bg-band-alt text-fg text-sm font-medium transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (authError === "forbidden") {
    return (
      <div className="w-full min-h-[calc(100vh-3.5rem)] bg-page text-fg flex items-center">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16">
          <h1 className="font-display font-semibold tracking-tight text-3xl sm:text-5xl text-danger">
            403 Access denied
          </h1>
          <p className="mt-3 text-sm text-fg-muted max-w-md">
            This portal is restricted to verified Sunway partner vendors and
            platform administrators.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center h-11 px-6 rounded-[4px] bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="w-full min-h-[calc(100vh-3.5rem)] bg-page text-fg flex items-center">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16">
          <h1 className="font-display font-semibold tracking-tight text-2xl sm:text-3xl text-fg">
            Unable to load vendor dashboard
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            {loadError ?? "No vendor data available."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void fetchDashboard(selectedVendorId, selectedSlot)}
              className="h-10 px-5 rounded-[4px] bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/"
              className="inline-flex items-center h-10 px-5 rounded-[4px] border border-hairline bg-band hover:bg-band-alt text-fg text-sm font-medium transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 overflow-x-hidden flex flex-col">
      <VendorHeader
        vendor={data.vendor}
        vendors={data.vendors}
        activeSlot={data.activeSlot}
        metrics={data.metrics}
        onSelectVendor={handleSelectVendor}
        onSelectSlot={handleSelectSlot}
      />

      <CheckInPanel vendorId={data.vendor.id} onCheckIn={handleCheckIn} />

      <BookingQueue
        bookings={data.bookings}
        onCheckIn={handleCheckIn}
        onMarkNoShow={handleMarkNoShow}
        onUndoNoShow={handleUndoNoShow}
      />

      <QuotaManager
        vendor={data.vendor}
        activeSlot={data.activeSlot}
        onUpdateQuota={handleUpdateQuota}
        onApplyPreset={handleApplyPreset}
        onUpdateOffer={handleUpdateOffer}
      />
    </div>
  );
}
