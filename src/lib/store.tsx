"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  Booking,
  DiscountPercent,
  EtaMinutes,
  MealSlot,
  MealSlotMeta,
  NewVendorInput,
  SpinFilters,
  SpinSession,
  StudentProfile,
  StudentStats,
  TrustEvent,
  TrustTier,
  Vendor,
  VendorMetrics,
  VendorOfferPatch,
  VendorPreset,
  VendorQuota,
} from "./types";
import { INITIAL_VENDORS } from "./vendors";

export const MEAL_SLOTS: MealSlotMeta[] = [
  {
    id: "breakfast",
    label: "Breakfast",
    shortLabel: "Breakfast",
    timeRange: "07:00–10:30",
    startHour: 7,
    endHour: 10.5,
  },
  {
    id: "lunch",
    label: "Lunch",
    shortLabel: "Lunch",
    timeRange: "11:00–14:30",
    startHour: 11,
    endHour: 14.5,
  },
  {
    id: "tea",
    label: "Tea Break",
    shortLabel: "Tea",
    timeRange: "14:30–17:30",
    startHour: 14.5,
    endHour: 17.5,
  },
  {
    id: "dinner",
    label: "Dinner",
    shortLabel: "Dinner",
    timeRange: "17:30–21:30",
    startHour: 17.5,
    endHour: 21.5,
  },
  {
    id: "supper",
    label: "Supper",
    shortLabel: "Supper",
    timeRange: "21:30–02:00",
    startHour: 21.5,
    endHour: 26,
  },
];

export function getCurrentMealSlot(date: Date = new Date()): MealSlot {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 7 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 14.5) return "lunch";
  if (hour >= 14.5 && hour < 17.5) return "tea";
  if (hour >= 17.5 && hour < 21.5) return "dinner";
  return "supper";
}

export function getTrustTier(score: number): TrustTier {
  if (score >= 90) return "trusted";
  if (score >= 80) return "warning";
  return "cooldown";
}

export function getDiscountForAttempt(
  attemptsUsed: number,
  trustScore: number
): DiscountPercent | null {
  if (trustScore < 80) return null;
  if (attemptsUsed >= 3) return null;

  if (trustScore < 90) {
    // Warning tier (80-89): first spin capped at 10%
    const ladder: DiscountPercent[] = [10, 5, 5];
    return ladder[attemptsUsed] ?? null;
  }

  const ladder: DiscountPercent[] = [20, 10, 5];
  return ladder[attemptsUsed] ?? null;
}

export function deriveCampusFromEmail(email: string): string {
  const lower = email.toLowerCase();
  if (lower.includes("sunway.edu.my") || lower.includes("sunway")) {
    return "Sunway University";
  }
  if (lower.includes("monash.edu") || lower.includes("monash")) {
    return "Monash Malaysia";
  }
  if (lower.includes("taylors.edu.my") || lower.includes("taylor")) {
    return "Taylor's University";
  }
  if (lower.includes("toa.edu.my") || lower.includes("oneacademy")) {
    return "The One Academy";
  }
  return "Sunway Campus";
}

const STORAGE_KEY = "spineat-sunway-state-v2";
const DECISION_WINDOW_MS = 60 * 1000;
const GRACE_CANCEL_MS = 10 * 60 * 1000;
const RUNNING_LATE_EXTENSION_MS = 10 * 60 * 1000;

// Deterministic seed timestamps (avoids Date.now() during Next.js prerender)
const SEED_TS_VERIFIED = 1765411200000;
const SEED_TS_PAST_1 = 1765454400000;
const SEED_TS_PAST_2 = 1765476000000;

interface PersistedState {
  student: StudentProfile;
  vendors: Vendor[];
  filters: SpinFilters;
  sessions: Record<MealSlot, SpinSession>;
  bookings: Booking[];
  selectedVendorId: string;
}

function createEmptySession(mealSlot: MealSlot): SpinSession {
  return {
    mealSlot,
    attemptsUsed: 0,
    rejectedVendorIds: [],
    currentResultVendorId: null,
    resultExpiresAt: null,
    lockedOut: false,
    activeBookingId: null,
  };
}

function createInitialSessions(): Record<MealSlot, SpinSession> {
  return {
    breakfast: createEmptySession("breakfast"),
    lunch: createEmptySession("lunch"),
    tea: createEmptySession("tea"),
    dinner: createEmptySession("dinner"),
    supper: createEmptySession("supper"),
  };
}

function createSeedBookings(): Booking[] {
  return [
    {
      id: "BK-SUN02",
      vendorId: "bowl-club-geo",
      vendorName: "The Bowl Club",
      vendorArea: "Sunway Geo",
      signatureDish: "Miso Roasted Tofu & Avocado Warm Grain Bowl",
      signaturePriceRm: 20.9,
      mealSlot: "dinner",
      discountPercent: 20,
      partySize: 2,
      mode: "squad",
      studentName: "Wei Lin",
      studentEmail: "weilin@imail.sunway.edu.my",
      checkInCode: "7392",
      qrPayload: JSON.stringify({
        app: "spineat-sunway",
        bookingId: "BK-SUN02",
        code: "7392",
        vendorId: "bowl-club-geo",
        discount: 20,
      }),
      status: "checked-in",
      etaMinutes: 30,
      createdAt: SEED_TS_PAST_2,
      graceCancelUntil: SEED_TS_PAST_2 + GRACE_CANCEL_MS,
      arriveBy: SEED_TS_PAST_2 + 30 * 60 * 1000,
      resolvedAt: SEED_TS_PAST_2 + 22 * 60 * 1000,
    },
    {
      id: "BK-SUN01",
      vendorId: "nasi-lemak-lagoon",
      vendorName: "Nasi Lemak Lagoon 11",
      vendorArea: "PJS 11",
      signatureDish: "Nasi Lemak Ayam Goreng Berempah",
      signaturePriceRm: 13.5,
      mealSlot: "lunch",
      discountPercent: 20,
      partySize: 1,
      mode: "solo",
      studentName: "Wei Lin",
      studentEmail: "weilin@imail.sunway.edu.my",
      checkInCode: "4185",
      qrPayload: JSON.stringify({
        app: "spineat-sunway",
        bookingId: "BK-SUN01",
        code: "4185",
        vendorId: "nasi-lemak-lagoon",
        discount: 20,
      }),
      status: "checked-in",
      etaMinutes: 15,
      createdAt: SEED_TS_PAST_1,
      graceCancelUntil: SEED_TS_PAST_1 + GRACE_CANCEL_MS,
      arriveBy: SEED_TS_PAST_1 + 15 * 60 * 1000,
      resolvedAt: SEED_TS_PAST_1 + 12 * 60 * 1000,
    },
  ];
}

function createInitialState(): PersistedState {
  return {
    student: {
      name: "Wei Lin",
      email: "weilin@imail.sunway.edu.my",
      campus: "Sunway University",
      university: "Sunway University",
      verified: true,
      trustScore: 100,
      trustHistory: [
        {
          id: "evt-seed-2",
          delta: 0,
          reason: "Checked in on time (max 100)",
          vendorName: "The Bowl Club",
          timestamp: SEED_TS_PAST_2 + 22 * 60 * 1000,
          resultingScore: 100,
        },
        {
          id: "evt-seed-1",
          delta: 0,
          reason: "Checked in on time (max 100)",
          vendorName: "Nasi Lemak Lagoon 11",
          timestamp: SEED_TS_PAST_1 + 12 * 60 * 1000,
          resultingScore: 100,
        },
        {
          id: "evt-init",
          delta: 0,
          reason: "Sunway student email verified",
          timestamp: SEED_TS_VERIFIED,
          resultingScore: 100,
        },
      ],
    },
    vendors: INITIAL_VENDORS,
    filters: {
      dietary: [],
      budget: "any",
      maxDistanceKm: 5,
      mode: "solo",
      partySize: 1,
    },
    sessions: createInitialSessions(),
    bookings: createSeedBookings(),
    selectedVendorId: "all",
  };
}

function generateFourDigitCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface ActionResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export interface SpinEatContextValue {
  hydrated: boolean;
  student: StudentProfile;
  studentStats: StudentStats;
  vendors: Vendor[];
  activeMealSlot: MealSlot;
  setActiveMealSlot: (slot: MealSlot) => void;
  filters: SpinFilters;
  updateFilters: (patch: Partial<SpinFilters>) => void;
  sessions: Record<MealSlot, SpinSession>;
  currentSession: SpinSession;
  eligibleVendors: Vendor[];
  nextDiscount: DiscountPercent | null;
  trustTier: TrustTier;
  bookings: Booking[];
  activeBooking: Booking | null;
  selectedVendorId: string;
  setSelectedVendorId: (id: string) => void;

  // Student actions
  recordSpinResult: (vendorId: string) => void;
  rejectCurrentSpin: () => void;
  acceptCurrentSpin: (etaMinutes?: EtaMinutes) => Booking | null;
  sendRunningLatePing: (bookingId: string) => ActionResult;
  cancelBooking: (bookingId: string) => ActionResult;
  verifyStudentEmail: (name: string, email: string) => void;
  resetSlotSession: (slot?: MealSlot) => void;
  resetDemoData: () => void;

  // Vendor actions
  checkInBooking: (bookingIdOrCodeOrQr: string) => ActionResult;
  markNoShow: (bookingId: string) => ActionResult;
  undoNoShow: (bookingId: string) => ActionResult;
  updateVendorQuota: (
    vendorId: string,
    slot: MealSlot,
    patch: Partial<VendorQuota>
  ) => void;
  addVendor: (input: NewVendorInput) => Vendor;
  updateVendorOffer: (vendorId: string, patch: VendorOfferPatch) => void;
  applyVendorPreset: (vendorId: string, preset: VendorPreset) => void;
  getVendorMetrics: (vendorId: string | "all") => VendorMetrics;
}

const SpinEatContext = createContext<SpinEatContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(() => createInitialState());
  const [activeMealSlot, setActiveMealSlot] = useState<MealSlot>("lunch");

  // Hydrate from localStorage on client mount (microtask avoids synchronous setState-in-effect lint)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setActiveMealSlot(getCurrentMealSlot());
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            student: parsed.student
              ? {
                  ...prev.student,
                  ...parsed.student,
                  campus:
                    parsed.student.campus ??
                    deriveCampusFromEmail(parsed.student.email ?? prev.student.email),
                }
              : prev.student,
            vendors:
              Array.isArray(parsed.vendors) && parsed.vendors.length > 0
                ? parsed.vendors
                : prev.vendors,
            sessions: parsed.sessions
              ? { ...createInitialSessions(), ...parsed.sessions }
              : prev.sessions,
          }));
        }
      } catch {
        // Ignore malformed storage and keep defaults
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage whenever state changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  // Cross-tab synchronization (e.g., Student tab + Vendor tab open together)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as PersistedState;
          setState(parsed);
        } catch {
          // Ignore parse errors
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const currentSession = state.sessions[activeMealSlot];
  const trustTier = getTrustTier(state.student.trustScore);

  const nextDiscount = useMemo(() => {
    if (currentSession.lockedOut || currentSession.activeBookingId) return null;
    return getDiscountForAttempt(
      currentSession.attemptsUsed,
      state.student.trustScore
    );
  }, [currentSession, state.student.trustScore]);

  // No-repeat spin fairness: exclude rejectedVendorIds when >1 vendor matches
  const eligibleVendors = useMemo(() => {
    const { dietary, budget, maxDistanceKm, partySize } = state.filters;
    const baseEligible = state.vendors.filter((vendor) => {
      const quota = vendor.quotas[activeMealSlot];
      if (!quota || !quota.enabled || quota.remainingTables <= 0) return false;
      if (vendor.distanceKm > maxDistanceKm) return false;
      if (vendor.maxPartySize < partySize) return false;

      for (const tag of dietary) {
        if (!vendor.dietaryTags.includes(tag)) return false;
      }

      if (budget === "under-15" && vendor.avgPriceRm > 15) return false;
      if (
        budget === "15-30" &&
        (vendor.avgPriceRm < 15 || vendor.avgPriceRm > 30)
      ) {
        return false;
      }

      return true;
    });

    if (baseEligible.length > 1) {
      return baseEligible.filter(
        (vendor) => !currentSession.rejectedVendorIds.includes(vendor.id)
      );
    }
    return baseEligible;
  }, [state.vendors, state.filters, activeMealSlot, currentSession.rejectedVendorIds]);

  const activeBooking = useMemo(() => {
    return state.bookings.find((b) => b.status === "active") ?? null;
  }, [state.bookings]);

  const studentStats = useMemo<StudentStats>(() => {
    const checkedIn = state.bookings.filter((b) => b.status === "checked-in");
    const uniqueSpotsVisited = new Set(checkedIn.map((b) => b.vendorId)).size;
    const totalSavedRaw = checkedIn.reduce(
      (sum, b) =>
        sum + b.signaturePriceRm * b.partySize * (b.discountPercent / 100),
      0
    );

    let onTimeStreak = 0;
    for (const b of state.bookings) {
      if (b.status === "checked-in") {
        onTimeStreak += 1;
      } else if (b.status === "no-show") {
        break;
      }
    }

    return {
      totalSavedRm: Math.round(totalSavedRaw * 100) / 100,
      uniqueSpotsVisited,
      onTimeStreak,
      totalCheckIns: checkedIn.length,
    };
  }, [state.bookings]);

  const getVendorMetrics = useCallback(
    (vendorId: string | "all"): VendorMetrics => {
      const scopedBookings =
        vendorId === "all"
          ? state.bookings
          : state.bookings.filter((b) => b.vendorId === vendorId);

      const upcomingTables = scopedBookings.filter(
        (b) => b.status === "active"
      ).length;
      const checkedInBookings = scopedBookings.filter(
        (b) => b.status === "checked-in"
      );
      const noShowCount = scopedBookings.filter(
        (b) => b.status === "no-show"
      ).length;

      const resolvedTotal = checkedInBookings.length + noShowCount;
      const showUpRatePct =
        resolvedTotal > 0
          ? Math.round((checkedInBookings.length / resolvedTotal) * 100)
          : 100;

      const estimatedRevenueRaw = checkedInBookings.reduce(
        (sum, b) =>
          sum +
          b.signaturePriceRm *
            b.partySize *
            (1 - b.discountPercent / 100),
        0
      );

      const scopedVendors =
        vendorId === "all"
          ? state.vendors
          : state.vendors.filter((v) => v.id === vendorId);

      const seatsLeftForActiveSlot = scopedVendors.reduce((sum, v) => {
        const q = v.quotas[activeMealSlot];
        return sum + (q && q.enabled ? q.remainingTables : 0);
      }, 0);

      return {
        upcomingTables,
        checkedInCount: checkedInBookings.length,
        showUpRatePct,
        estimatedRevenueRm: Math.round(estimatedRevenueRaw * 100) / 100,
        seatsLeftForActiveSlot,
      };
    },
    [state.bookings, state.vendors, activeMealSlot]
  );

  const updateFilters = useCallback((patch: Partial<SpinFilters>) => {
    setState((prev) => {
      const nextFilters: SpinFilters = { ...prev.filters, ...patch };
      if (patch.mode === "solo") {
        nextFilters.partySize = 1;
      } else if (patch.mode === "squad" && nextFilters.partySize < 2) {
        nextFilters.partySize = 3;
      }
      return { ...prev, filters: nextFilters };
    });
  }, []);

  const setSelectedVendorId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, selectedVendorId: id }));
  }, []);

  const recordSpinResult = useCallback(
    (vendorId: string) => {
      setState((prev) => {
        const session = prev.sessions[activeMealSlot];
        if (session.lockedOut || session.activeBookingId) return prev;
        if (session.attemptsUsed >= 3) return prev;

        const updated: SpinSession = {
          ...session,
          attemptsUsed: session.attemptsUsed + 1,
          currentResultVendorId: vendorId,
          resultExpiresAt: Date.now() + DECISION_WINDOW_MS,
        };

        return {
          ...prev,
          sessions: {
            ...prev.sessions,
            [activeMealSlot]: updated,
          },
        };
      });
    },
    [activeMealSlot]
  );

  const rejectCurrentSpin = useCallback(() => {
    setState((prev) => {
      const session = prev.sessions[activeMealSlot];
      const rejectedId = session.currentResultVendorId;
      const nextRejected = rejectedId
        ? Array.from(new Set([...session.rejectedVendorIds, rejectedId]))
        : session.rejectedVendorIds;

      const lockedOut = session.attemptsUsed >= 3;

      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [activeMealSlot]: {
            ...session,
            rejectedVendorIds: nextRejected,
            currentResultVendorId: null,
            resultExpiresAt: null,
            lockedOut,
          },
        },
      };
    });
  }, [activeMealSlot]);

  const acceptCurrentSpin = useCallback(
    (etaMinutes: EtaMinutes = 30): Booking | null => {
      let createdBooking: Booking | null = null;

      setState((prev) => {
        const session = prev.sessions[activeMealSlot];
        if (!session.currentResultVendorId) return prev;

        const vendor = prev.vendors.find(
          (v) => v.id === session.currentResultVendorId
        );
        if (!vendor) return prev;

        const quota = vendor.quotas[activeMealSlot];
        if (!quota.enabled || quota.remainingTables <= 0) return prev;

        const attemptIdx = Math.max(0, session.attemptsUsed - 1);
        const rawDiscount =
          getDiscountForAttempt(attemptIdx, prev.student.trustScore) ?? 5;
        const effectiveDiscount = Math.min(
          rawDiscount,
          quota.maxDiscount
        ) as DiscountPercent;

        const now = Date.now();
        const id = `BK-${now.toString(36).toUpperCase().slice(-5)}`;
        const checkInCode = generateFourDigitCode();
        const qrPayload = JSON.stringify({
          app: "spineat-sunway",
          bookingId: id,
          code: checkInCode,
          vendorId: vendor.id,
          discount: effectiveDiscount,
        });

        const booking: Booking = {
          id,
          vendorId: vendor.id,
          vendorName: vendor.name,
          vendorArea: vendor.area,
          signatureDish: vendor.signatureDish,
          signaturePriceRm: vendor.signaturePriceRm,
          mealSlot: activeMealSlot,
          discountPercent: effectiveDiscount,
          partySize: prev.filters.partySize,
          mode: prev.filters.mode,
          studentName: prev.student.name,
          studentEmail: prev.student.email,
          checkInCode,
          qrPayload,
          status: "active",
          etaMinutes,
          latePingSent: false,
          createdAt: now,
          graceCancelUntil: now + GRACE_CANCEL_MS,
          arriveBy: now + etaMinutes * 60 * 1000,
        };

        createdBooking = booking;

        const nextVendors = prev.vendors.map((v) => {
          if (v.id !== vendor.id) return v;
          return {
            ...v,
            quotas: {
              ...v.quotas,
              [activeMealSlot]: {
                ...v.quotas[activeMealSlot],
                remainingTables: Math.max(
                  0,
                  v.quotas[activeMealSlot].remainingTables - 1
                ),
              },
            },
          };
        });

        return {
          ...prev,
          vendors: nextVendors,
          bookings: [booking, ...prev.bookings],
          sessions: {
            ...prev.sessions,
            [activeMealSlot]: {
              ...session,
              currentResultVendorId: null,
              resultExpiresAt: null,
              activeBookingId: booking.id,
            },
          },
        };
      });

      return createdBooking;
    },
    [activeMealSlot]
  );

  const sendRunningLatePing = useCallback((bookingId: string): ActionResult => {
    let result: ActionResult = { ok: false, error: "Booking not found." };

    setState((prev) => {
      const booking = prev.bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== "active") {
        result = {
          ok: false,
          error: "Only active bookings can send a running-late ping.",
        };
        return prev;
      }
      if (booking.latePingSent) {
        result = {
          ok: false,
          error: "Running-late courtesy (+10 min) was already sent.",
        };
        return prev;
      }

      const now = Date.now();
      const updatedBooking: Booking = {
        ...booking,
        arriveBy: booking.arriveBy + RUNNING_LATE_EXTENSION_MS,
        latePingSent: true,
        latePingAt: now,
      };
      result = { ok: true, booking: updatedBooking };

      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? updatedBooking : b
        ),
      };
    });

    return result;
  }, []);

  const cancelBooking = useCallback((bookingId: string): ActionResult => {
    let result: ActionResult = { ok: false, error: "Booking not found." };

    setState((prev) => {
      const booking = prev.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        result = { ok: false, error: "Booking not found." };
        return prev;
      }
      if (booking.status !== "active") {
        result = { ok: false, error: "Booking is no longer active." };
        return prev;
      }
      if (Date.now() > booking.graceCancelUntil) {
        result = {
          ok: false,
          error:
            "The 10-minute grace window has ended. Show up to keep your Trust Score.",
        };
        return prev;
      }

      const updatedBooking: Booking = {
        ...booking,
        status: "cancelled",
        resolvedAt: Date.now(),
      };
      result = { ok: true, booking: updatedBooking };

      const nextVendors = prev.vendors.map((v) => {
        if (v.id !== booking.vendorId) return v;
        const slotQuota = v.quotas[booking.mealSlot];
        return {
          ...v,
          quotas: {
            ...v.quotas,
            [booking.mealSlot]: {
              ...slotQuota,
              remainingTables: Math.min(
                slotQuota.totalTables,
                slotQuota.remainingTables + 1
              ),
            },
          },
        };
      });

      const slotSession = prev.sessions[booking.mealSlot];
      return {
        ...prev,
        vendors: nextVendors,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? updatedBooking : b
        ),
        sessions: {
          ...prev.sessions,
          [booking.mealSlot]: {
            ...slotSession,
            activeBookingId: null,
            // Forfeit remaining spins for this meal slot to prevent discount farming
            lockedOut: true,
          },
        },
      };
    });

    return result;
  }, []);

  const checkInBooking = useCallback(
    (bookingIdOrCodeOrQr: string): ActionResult => {
      let result: ActionResult = {
        ok: false,
        error: "No active booking matches that code.",
      };

      const trimmed = bookingIdOrCodeOrQr.trim();
      let lookupId = trimmed;
      let lookupCode = trimmed;

      if (trimmed.startsWith("{")) {
        try {
          const parsed = JSON.parse(trimmed) as {
            bookingId?: string;
            code?: string;
          };
          if (parsed.bookingId) lookupId = parsed.bookingId;
          if (parsed.code) lookupCode = parsed.code;
        } catch {
          // Treat as raw string
        }
      }

      setState((prev) => {
        const booking = prev.bookings.find(
          (b) =>
            b.status === "active" &&
            (b.id.toLowerCase() === lookupId.toLowerCase() ||
              b.checkInCode === lookupCode)
        );

        if (!booking) {
          result = {
            ok: false,
            error: "No active booking matches that code or QR.",
          };
          return prev;
        }

        const now = Date.now();
        const updatedBooking: Booking = {
          ...booking,
          status: "checked-in",
          resolvedAt: now,
        };
        result = { ok: true, booking: updatedBooking };

        const newScore = Math.min(100, prev.student.trustScore + 3);
        const delta = newScore - prev.student.trustScore;
        const event: TrustEvent = {
          id: `evt-${now}`,
          delta: delta > 0 ? delta : 0,
          reason:
            delta > 0
              ? `Checked in on time (+${delta})`
              : "Checked in on time (max 100)",
          vendorName: booking.vendorName,
          timestamp: now,
          resultingScore: newScore,
        };

        const slotSession = prev.sessions[booking.mealSlot];

        return {
          ...prev,
          student: {
            ...prev.student,
            trustScore: newScore,
            trustHistory: [event, ...prev.student.trustHistory],
          },
          bookings: prev.bookings.map((b) =>
            b.id === booking.id ? updatedBooking : b
          ),
          sessions: {
            ...prev.sessions,
            [booking.mealSlot]: {
              ...slotSession,
              activeBookingId: null,
              lockedOut: true,
            },
          },
        };
      });

      return result;
    },
    []
  );

  const markNoShow = useCallback((bookingId: string): ActionResult => {
    let result: ActionResult = { ok: false, error: "Booking not found." };

    setState((prev) => {
      const booking = prev.bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== "active") {
        result = {
          ok: false,
          error: "Only active bookings can be marked no-show.",
        };
        return prev;
      }

      const now = Date.now();
      const updatedBooking: Booking = {
        ...booking,
        status: "no-show",
        resolvedAt: now,
      };
      result = { ok: true, booking: updatedBooking };

      const newScore = Math.max(0, prev.student.trustScore - 10);
      const event: TrustEvent = {
        id: `evt-${now}`,
        delta: -10,
        reason: "Marked no-show by vendor",
        vendorName: booking.vendorName,
        timestamp: now,
        resultingScore: newScore,
      };

      const slotSession = prev.sessions[booking.mealSlot];

      return {
        ...prev,
        student: {
          ...prev.student,
          trustScore: newScore,
          trustHistory: [event, ...prev.student.trustHistory],
        },
        bookings: prev.bookings.map((b) =>
          b.id === booking.id ? updatedBooking : b
        ),
        sessions: {
          ...prev.sessions,
          [booking.mealSlot]: {
            ...slotSession,
            activeBookingId: null,
            lockedOut: true,
          },
        },
      };
    });

    return result;
  }, []);

  const undoNoShow = useCallback((bookingId: string): ActionResult => {
    let result: ActionResult = { ok: false, error: "Booking not found." };

    setState((prev) => {
      const booking = prev.bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== "no-show") {
        result = {
          ok: false,
          error: "Only no-show bookings can be forgiven.",
        };
        return prev;
      }

      const now = Date.now();
      const updatedBooking: Booking = {
        ...booking,
        status: "checked-in",
        noShowUndone: true,
        resolvedAt: now,
      };
      result = { ok: true, booking: updatedBooking };

      const newScore = Math.min(100, prev.student.trustScore + 10);
      const restored = newScore - prev.student.trustScore;
      const event: TrustEvent = {
        id: `evt-${now}`,
        delta: restored,
        reason: `No-show forgiven by vendor (+${restored})`,
        vendorName: booking.vendorName,
        timestamp: now,
        resultingScore: newScore,
      };

      return {
        ...prev,
        student: {
          ...prev.student,
          trustScore: newScore,
          trustHistory: [event, ...prev.student.trustHistory],
        },
        bookings: prev.bookings.map((b) =>
          b.id === booking.id ? updatedBooking : b
        ),
      };
    });

    return result;
  }, []);

  const updateVendorQuota = useCallback(
    (vendorId: string, slot: MealSlot, patch: Partial<VendorQuota>) => {
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) => {
          if (v.id !== vendorId) return v;
          const current = v.quotas[slot];
          const nextQuota: VendorQuota = { ...current, ...patch };
          if (
            patch.totalTables !== undefined &&
            patch.remainingTables === undefined
          ) {
            nextQuota.remainingTables = Math.min(
              patch.totalTables,
              Math.max(
                0,
                current.remainingTables +
                  (patch.totalTables - current.totalTables)
              )
            );
          }
          return {
            ...v,
            quotas: {
              ...v.quotas,
              [slot]: nextQuota,
            },
          };
        }),
      }));
    },
    []
  );

  const addVendor = useCallback((input: NewVendorInput): Vendor => {
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const id = `${slug || "shop"}-${Date.now().toString(36).slice(-4)}`;
    const price = Math.max(5, Math.round(input.avgPriceRm * 100) / 100);
    const sigPrice = input.signaturePriceRm ?? price;
    const distance = Math.max(0.1, Math.round(input.distanceKm * 10) / 10);

    const newVendor: Vendor = {
      id,
      name: input.name.trim(),
      area: input.area,
      address: input.address?.trim() || `${input.area}, Bandar Sunway`,
      distanceKm: distance,
      walkMinutes: Math.max(2, Math.round(distance * 12)),
      dietaryTags: input.dietaryTags,
      avgPriceRm: price,
      signatureDish: input.signatureDish.trim(),
      signaturePriceRm: sigPrice,
      offerNote: input.offerNote?.trim() || "Valid on all dine-in mains + drinks",
      campusLandmark:
        input.campusLandmark?.trim() ||
        `${Math.max(2, Math.round(distance * 12))} min from Sunway campus`,
      soloFriendly: true,
      maxPartySize: input.maxPartySize ?? 6,
      vibeNote: "Newly joined Sunway partner eatery.",
      coords: { lat: 3.068, lng: 101.605 },
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${input.name.trim()} ${input.area} Bandar Sunway`
      )}`,
      quotas: {
        breakfast: { enabled: true, totalTables: 6, remainingTables: 6, maxDiscount: 20 },
        lunch: { enabled: true, totalTables: 5, remainingTables: 5, maxDiscount: 20 },
        tea: { enabled: true, totalTables: 10, remainingTables: 10, maxDiscount: 20 },
        dinner: { enabled: true, totalTables: 6, remainingTables: 6, maxDiscount: 20 },
        supper: { enabled: true, totalTables: 8, remainingTables: 8, maxDiscount: 20 },
      },
    };

    setState((prev) => ({
      ...prev,
      vendors: [newVendor, ...prev.vendors],
      selectedVendorId: newVendor.id,
    }));

    return newVendor;
  }, []);

  const updateVendorOffer = useCallback(
    (vendorId: string, patch: VendorOfferPatch) => {
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) => {
          if (v.id !== vendorId) return v;
          const nextAvg = patch.avgPriceRm ?? v.avgPriceRm;
          const nextSigPrice =
            patch.signaturePriceRm ??
            (patch.avgPriceRm !== undefined ? patch.avgPriceRm : v.signaturePriceRm);
          return {
            ...v,
            signatureDish:
              patch.signatureDish !== undefined
                ? patch.signatureDish.trim() || v.signatureDish
                : v.signatureDish,
            avgPriceRm: nextAvg,
            signaturePriceRm: nextSigPrice,
            offerNote:
              patch.offerNote !== undefined
                ? patch.offerNote.trim() || v.offerNote
                : v.offerNote,
          };
        }),
      }));
    },
    []
  );

  const applyVendorPreset = useCallback(
    (vendorId: string, preset: VendorPreset) => {
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) => {
          if (v.id !== vendorId) return v;

          if (preset === "pause-all") {
            return {
              ...v,
              quotas: {
                breakfast: { ...v.quotas.breakfast, enabled: false },
                lunch: { ...v.quotas.lunch, enabled: false },
                tea: { ...v.quotas.tea, enabled: false },
                dinner: { ...v.quotas.dinner, enabled: false },
                supper: { ...v.quotas.supper, enabled: false },
              },
            };
          }

          if (preset === "cap-lunch") {
            return {
              ...v,
              quotas: {
                ...v.quotas,
                lunch: {
                  enabled: true,
                  totalTables: 3,
                  remainingTables: Math.min(3, Math.max(1, v.quotas.lunch.remainingTables)),
                  maxDiscount: 10,
                },
              },
            };
          }

          // boost-offpeak: open Tea & Supper generously at 20% off
          return {
            ...v,
            quotas: {
              ...v.quotas,
              tea: {
                enabled: true,
                totalTables: 12,
                remainingTables: 12,
                maxDiscount: 20,
              },
              supper: {
                enabled: true,
                totalTables: 12,
                remainingTables: 12,
                maxDiscount: 20,
              },
            },
          };
        }),
      }));
    },
    []
  );

  const verifyStudentEmail = useCallback((name: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || "Sunway Student";
    const campus = deriveCampusFromEmail(cleanEmail);
    const isEduMy = cleanEmail.endsWith(".edu.my");
    setState((prev) => ({
      ...prev,
      student: {
        ...prev.student,
        name: cleanName,
        email: cleanEmail,
        campus,
        university: campus,
        verified: isEduMy || cleanEmail.includes("@"),
      },
    }));
  }, []);

  const resetSlotSession = useCallback(
    (slot?: MealSlot) => {
      const target = slot ?? activeMealSlot;
      setState((prev) => ({
        ...prev,
        sessions: {
          ...prev.sessions,
          [target]: createEmptySession(target),
        },
      }));
    },
    [activeMealSlot]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value: SpinEatContextValue = {
    hydrated,
    student: state.student,
    studentStats,
    vendors: state.vendors,
    activeMealSlot,
    setActiveMealSlot,
    filters: state.filters,
    updateFilters,
    sessions: state.sessions,
    currentSession,
    eligibleVendors,
    nextDiscount,
    trustTier,
    bookings: state.bookings,
    activeBooking,
    selectedVendorId: state.selectedVendorId,
    setSelectedVendorId,
    recordSpinResult,
    rejectCurrentSpin,
    acceptCurrentSpin,
    sendRunningLatePing,
    cancelBooking,
    verifyStudentEmail,
    resetSlotSession,
    resetDemoData,
    checkInBooking,
    markNoShow,
    undoNoShow,
    updateVendorQuota,
    addVendor,
    updateVendorOffer,
    applyVendorPreset,
    getVendorMetrics,
  };

  return (
    <SpinEatContext.Provider value={value}>{children}</SpinEatContext.Provider>
  );
}

export function useSpinEat(): SpinEatContextValue {
  const ctx = useContext(SpinEatContext);
  if (!ctx) {
    throw new Error("useSpinEat must be used within a StoreProvider");
  }
  return ctx;
}
