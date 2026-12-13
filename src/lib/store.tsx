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
  MealSlot,
  MealSlotMeta,
  SpinFilters,
  SpinSession,
  StudentProfile,
  TrustEvent,
  TrustTier,
  Vendor,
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

const STORAGE_KEY = "spineat-sunway-state-v1";
const DECISION_WINDOW_MS = 60 * 1000;
const GRACE_CANCEL_MS = 10 * 60 * 1000;
const ARRIVE_BY_MS = 45 * 60 * 1000;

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

function createInitialState(): PersistedState {
  return {
    student: {
      name: "Wei Lin",
      email: "weilin@imail.sunway.edu.my",
      university: "Sunway University",
      verified: true,
      trustScore: 100,
      trustHistory: [
        {
          id: "evt-init",
          delta: 0,
          reason: "Sunway student email verified",
          timestamp: 1735689600000,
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
    bookings: [],
    selectedVendorId: "all",
  };
}

function generateFourDigitCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function extractUniversity(email: string): string {
  const lower = email.toLowerCase();
  if (lower.includes("sunway")) return "Sunway University";
  if (lower.includes("monash")) return "Monash University Malaysia";
  if (lower.includes("taylor")) return "Taylor's University";
  if (lower.includes("toa")) return "The One Academy";
  if (lower.includes("inti")) return "INTI Subang";
  return "Bandar Sunway Campus";
}

export interface ActionResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export interface SpinEatContextValue {
  hydrated: boolean;
  student: StudentProfile;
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
  acceptCurrentSpin: () => Booking | null;
  cancelBooking: (bookingId: string) => ActionResult;
  verifyStudentEmail: (name: string, email: string) => void;
  resetSlotSession: (slot?: MealSlot) => void;
  resetDemoData: () => void;

  // Vendor actions
  checkInBooking: (bookingIdOrCodeOrQr: string) => ActionResult;
  markNoShow: (bookingId: string) => ActionResult;
  updateVendorQuota: (
    vendorId: string,
    slot: MealSlot,
    patch: Partial<VendorQuota>
  ) => void;
}

const SpinEatContext = createContext<SpinEatContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(() => createInitialState());
  const [activeMealSlot, setActiveMealSlot] = useState<MealSlot>("lunch");

  // Hydrate from localStorage on client mount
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

  const eligibleVendors = useMemo(() => {
    const { dietary, budget, maxDistanceKm, partySize } = state.filters;
    return state.vendors.filter((vendor) => {
      const quota = vendor.quotas[activeMealSlot];
      if (!quota || !quota.enabled || quota.remainingTables <= 0) return false;
      if (vendor.distanceKm > maxDistanceKm) return false;
      if (vendor.maxPartySize < partySize) return false;
      if (currentSession.rejectedVendorIds.includes(vendor.id)) return false;

      // Hard dietary filters: vendor must satisfy EVERY selected tag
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
  }, [state.vendors, state.filters, activeMealSlot, currentSession.rejectedVendorIds]);

  const activeBooking = useMemo(() => {
    return (
      state.bookings.find((b) => b.status === "active") ?? null
    );
  }, [state.bookings]);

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

  const acceptCurrentSpin = useCallback((): Booking | null => {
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
        createdAt: now,
        graceCancelUntil: now + GRACE_CANCEL_MS,
        arriveBy: now + ARRIVE_BY_MS,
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
  }, [activeMealSlot]);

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
        result = { ok: false, error: "Only active bookings can be marked no-show." };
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
              Math.max(0, current.remainingTables + (patch.totalTables - current.totalTables))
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

  const verifyStudentEmail = useCallback((name: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || "Sunway Student";
    setState((prev) => ({
      ...prev,
      student: {
        ...prev.student,
        name: cleanName,
        email: cleanEmail,
        university: extractUniversity(cleanEmail),
        verified: true,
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
    cancelBooking,
    verifyStudentEmail,
    resetSlotSession,
    resetDemoData,
    checkInBooking,
    markNoShow,
    updateVendorQuota,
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
