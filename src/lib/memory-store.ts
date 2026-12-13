import bcrypt from "bcryptjs";
import { INITIAL_VENDORS } from "./vendors";
import type {
  ApiBookingStatus,
  DiscountPercent,
  EtaMinutes,
  MealSlot,
  UserRole,
  VendorDTO,
} from "./types";

export interface MemUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  campus: string;
  verified: boolean;
  trustScore: number;
  cooldownUntil: Date | null;
  vendorId: string | null;
  createdAt: Date;
}

export interface MemSpinSession {
  id: string;
  userId: string;
  dateKey: string;
  mealSlot: MealSlot;
  attemptsUsed: number;
  rejectedVendorIds: string[];
  pendingVendorId: string | null;
  pendingDiscount: DiscountPercent | null;
  pendingExpiresAt: Date | null;
  locked: boolean;
  bookingId: string | null;
}

export interface MemBooking {
  id: string;
  code: string;
  qrToken: string;
  userId: string;
  vendorId: string;
  mealSlot: MealSlot;
  partySize: number;
  discountPercent: DiscountPercent;
  estimatedSavedRm: number;
  etaMinutes: EtaMinutes;
  arriveBy: Date;
  latePingSent: boolean;
  latePingAt: Date | null;
  status: ApiBookingStatus;
  noShowUndone: boolean;
  createdAt: Date;
  checkedInAt: Date | null;
}

export interface MemTrustEvent {
  id: string;
  userId: string;
  delta: number;
  reason: string;
  bookingId: string | null;
  createdAt: Date;
}

export interface MemAuditLog {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  meta: Record<string, unknown>;
  createdAt: Date;
}

export interface MemoryDatabase {
  users: MemUser[];
  vendors: VendorDTO[];
  spinSessions: MemSpinSession[];
  bookings: MemBooking[];
  trustEvents: MemTrustEvent[];
  auditLogs: MemAuditLog[];
}

const globalForMemDb = globalThis as unknown as {
  __makanwheelMemDb?: MemoryDatabase;
};

function cloneVendors(): VendorDTO[] {
  return INITIAL_VENDORS.map((v) => ({
    ...v,
    dietaryTags: [...v.dietaryTags],
    coords: { ...v.coords },
    quotas: {
      breakfast: { ...v.quotas.breakfast },
      lunch: { ...v.quotas.lunch },
      tea: { ...v.quotas.tea },
      dinner: { ...v.quotas.dinner },
      supper: { ...v.quotas.supper },
    },
  }));
}

function createInitialMemoryDb(): MemoryDatabase {
  const now = Date.now();
  const vendors = cloneVendors();
  const firstSunwayGeo =
    vendors.find((v) => v.area === "Sunway Geo") ?? vendors[0];

  const users: MemUser[] = [
    {
      id: "demo-student-1",
      name: "Wei Lin",
      email: "student@imail.sunway.edu.my",
      passwordHash: bcrypt.hashSync("Sunway123!", 10),
      role: "STUDENT",
      campus: "Sunway University",
      verified: true,
      trustScore: 100,
      cooldownUntil: null,
      vendorId: null,
      createdAt: new Date(now - 7 * 24 * 3600 * 1000),
    },
    {
      id: "demo-vendor-1",
      name: "Kopi & Kaya Geo Manager",
      email: "vendor@sunwaygeo.my",
      passwordHash: bcrypt.hashSync("Vendor123!", 10),
      role: "VENDOR",
      campus: "Sunway Geo",
      verified: true,
      trustScore: 100,
      cooldownUntil: null,
      vendorId: firstSunwayGeo.id,
      createdAt: new Date(now - 14 * 24 * 3600 * 1000),
    },
    {
      id: "demo-admin-1",
      name: "MakanWheel Ops Admin",
      email: "admin@makanwheel.my",
      passwordHash: bcrypt.hashSync("Admin123!", 10),
      role: "ADMIN",
      campus: "Sunway HQ",
      verified: true,
      trustScore: 100,
      cooldownUntil: null,
      vendorId: null,
      createdAt: new Date(now - 30 * 24 * 3600 * 1000),
    },
  ];

  const bookings: MemBooking[] = [
    {
      id: "BK-SUN01",
      code: "4185",
      qrToken: "MW-QR-SUN01-4185",
      userId: "demo-student-1",
      vendorId: "nasi-lemak-lagoon",
      mealSlot: "lunch",
      partySize: 1,
      discountPercent: 20,
      estimatedSavedRm: 2.7,
      etaMinutes: 15,
      arriveBy: new Date(now - 48 * 3600 * 1000),
      latePingSent: false,
      latePingAt: null,
      status: "CHECKED_IN",
      noShowUndone: false,
      createdAt: new Date(now - 48 * 3600 * 1000 - 15 * 60 * 1000),
      checkedInAt: new Date(now - 48 * 3600 * 1000 - 3 * 60 * 1000),
    },
    {
      id: "BK-SUN02",
      code: "7392",
      qrToken: "MW-QR-SUN02-7392",
      userId: "demo-student-1",
      vendorId: "bowl-club-geo",
      mealSlot: "dinner",
      partySize: 2,
      discountPercent: 20,
      estimatedSavedRm: 8.36,
      etaMinutes: 30,
      arriveBy: new Date(now - 24 * 3600 * 1000),
      latePingSent: false,
      latePingAt: null,
      status: "CHECKED_IN",
      noShowUndone: false,
      createdAt: new Date(now - 24 * 3600 * 1000 - 30 * 60 * 1000),
      checkedInAt: new Date(now - 24 * 3600 * 1000 - 8 * 60 * 1000),
    },
  ];

  const trustEvents: MemTrustEvent[] = [
    {
      id: "evt-seed-3",
      userId: "demo-student-1",
      delta: 0,
      reason: "Checked in on time at The Bowl Club (max 100)",
      bookingId: "BK-SUN02",
      createdAt: new Date(now - 24 * 3600 * 1000),
    },
    {
      id: "evt-seed-2",
      userId: "demo-student-1",
      delta: 0,
      reason: "Checked in on time at Nasi Lemak Lagoon 11 (max 100)",
      bookingId: "BK-SUN01",
      createdAt: new Date(now - 48 * 3600 * 1000),
    },
    {
      id: "evt-seed-1",
      userId: "demo-student-1",
      delta: 0,
      reason: "Campus email verified — starting Trust Score 100",
      bookingId: null,
      createdAt: new Date(now - 72 * 3600 * 1000),
    },
  ];

  const auditLogs: MemAuditLog[] = [
    {
      id: "audit-seed-1",
      actorId: "demo-admin-1",
      action: "SYSTEM_BOOT",
      targetType: "SYSTEM",
      targetId: "spineat-sunway",
      meta: {
        mode: "memory-preview",
        vendorsSeeded: vendors.length,
      },
      createdAt: new Date(now - 60 * 1000),
    },
  ];

  return {
    users,
    vendors,
    spinSessions: [],
    bookings,
    trustEvents,
    auditLogs,
  };
}

export function getMemoryDb(): MemoryDatabase {
  if (!globalForMemDb.__makanwheelMemDb) {
    globalForMemDb.__makanwheelMemDb = createInitialMemoryDb();
  }
  return globalForMemDb.__makanwheelMemDb;
}
