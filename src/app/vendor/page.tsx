"use client";

import React, { useState } from "react";
import { useSpinEat } from "@/lib/store";
import { VendorHeader } from "@/components/vendor/VendorHeader";
import { CheckInPanel } from "@/components/vendor/CheckInPanel";
import { BookingQueue } from "@/components/vendor/BookingQueue";
import { QuotaManager } from "@/components/vendor/QuotaManager";
import { OnboardVendorModal } from "@/components/vendor/OnboardVendorModal";

export default function VendorPortalPage() {
  const {
    hydrated,
    vendors,
    bookings,
    activeMealSlot,
    selectedVendorId,
    setSelectedVendorId,
    checkInBooking,
    markNoShow,
    undoNoShow,
    updateVendorQuota,
    addVendor,
    updateVendorOffer,
    applyVendorPreset,
    getVendorMetrics,
  } = useSpinEat();

  const [onboardOpen, setOnboardOpen] = useState(false);

  const metrics = getVendorMetrics(selectedVendorId);

  return (
    <div className="space-y-4 sm:space-y-5">
      <VendorHeader
        vendors={vendors}
        selectedVendorId={selectedVendorId}
        onSelectVendor={setSelectedVendorId}
        bookings={bookings}
        activeMealSlot={activeMealSlot}
        metrics={metrics}
        onOpenOnboard={() => setOnboardOpen(true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] gap-4 sm:gap-5 items-start">
        <div className="space-y-4 sm:space-y-5 min-w-0">
          <CheckInPanel
            bookings={bookings}
            selectedVendorId={selectedVendorId}
            onCheckIn={checkInBooking}
          />
          <BookingQueue
            bookings={bookings}
            selectedVendorId={selectedVendorId}
            hydrated={hydrated}
            onConfirmArrival={checkInBooking}
            onMarkNoShow={markNoShow}
            onUndoNoShow={undoNoShow}
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-20">
          <QuotaManager
            vendors={vendors}
            selectedVendorId={selectedVendorId}
            onSelectVendor={setSelectedVendorId}
            activeMealSlot={activeMealSlot}
            onUpdateQuota={updateVendorQuota}
            onApplyPreset={applyVendorPreset}
            onUpdateOffer={updateVendorOffer}
          />
        </div>
      </div>

      <OnboardVendorModal
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
        onAddVendor={addVendor}
      />
    </div>
  );
}
