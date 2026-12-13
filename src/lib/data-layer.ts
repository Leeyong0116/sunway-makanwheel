import crypto from "crypto";
import { BookingStatus as PrismaBookingStatus, UserRole as PrismaUserRole } from "@prisma/client";
import { getDbMode, getPrisma } from "./db";
import { getMemoryDb } from "./memory-store";
import { acquireSeatLock, getRedisHealth, releaseSeatLock } from "./redis";
import {
  DEFAULT_VENDOR_IMAGE_URL,
  deriveBudgetTier,
  deriveDistanceRing,
  makeQuotas,
  MEAL_SLOT_IDS,
} from "./vendors";
import type {
  AdminOverviewResponse,
  AdminUserRow,
  ApiBookingStatus,
  AuditLogDTO,
  AuthUserDTO,
  Booking,
  BookingStatus,
  DietaryTag,
  DiscountPercent,
  EtaMinutes,
  MealSlot,
  NewVendorInput,
  SpinFilters,
  SpinResponse,
  SpinSessionDTO,
  StudentBootstrapResponse,
  StudentStats,
  SunwayArea,
  TrustEvent,
  UserRole,
  VendorDashboardResponse,
  VendorDTO,
  VendorMetrics,
  VendorOfferPatch,
  VendorPreset,
  VendorQuota,
} from "./types";

const DECISION_WINDOW_MS = 60 * 1000;
const GRACE_CANCEL_MS = 10 * 60 * 1000;
const RUNNING_LATE_EXTENSION_MS = 10 * 60 * 1000;
const COOLDOWN_MS = 48 * 60 * 60 * 1000;

export class ApiError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function getCurrentMealSlot(date: Date = new Date()): MealSlot {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 7 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 14.5) return "lunch";
  if (hour >= 14.5 && hour < 17.5) return "tea";
  if (hour >= 17.5 && hour < 21.5) return "dinner";
  return "supper";
}

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDiscountForAttempt(
  attemptsUsed: number,
  trustScore: number
): DiscountPercent | null {
  if (trustScore < 80) return null;
  if (attemptsUsed >= 3) return null;
  if (trustScore < 90) {
    const ladder: DiscountPercent[] = [10, 5, 5];
    return ladder[attemptsUsed] ?? null;
  }
  const ladder: DiscountPercent[] = [20, 10, 5];
  return ladder[attemptsUsed] ?? null;
}

export function deriveCampusFromEmail(email: string): string {
  const lower = email.toLowerCase();
  if (lower.includes("sunway")) return "Sunway University";
  if (lower.includes("monash")) return "Monash Malaysia";
  if (lower.includes("taylor")) return "Taylor's University";
  if (lower.includes("toa.edu.my") || lower.includes("oneacademy")) {
    return "The One Academy";
  }
  return "Sunway University";
}

function clampTrust(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function clampDiscount(val: number): DiscountPercent {
  if (val >= 20) return 20;
  if (val >= 10) return 10;
  return 5;
}

function toBookingStatus(status: ApiBookingStatus | PrismaBookingStatus): BookingStatus {
  switch (status) {
    case "ACTIVE":
      return "active";
    case "CHECKED_IN":
      return "checked-in";
    case "CANCELLED":
      return "cancelled";
    case "NO_SHOW":
      return "no-show";
  }
}

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function generateFourDigitCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function slugifyVendorId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return `${base || "vendor"}-${crypto.randomBytes(2).toString("hex")}`;
}

function toAuthUserDTO(u: {
  id: string;
  name: string;
  email: string;
  role: UserRole | PrismaUserRole;
  campus: string;
  verified: boolean;
  trustScore: number;
  cooldownUntil: Date | null;
  vendorId: string | null;
  createdAt: Date;
}): AuthUserDTO {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as UserRole,
    campus: u.campus,
    verified: u.verified,
    trustScore: u.trustScore,
    cooldownUntil: u.cooldownUntil ? u.cooldownUntil.toISOString() : null,
    vendorId: u.vendorId,
    createdAt: u.createdAt.toISOString(),
  };
}

function mapPrismaVendor(v: {
  id: string;
  name: string;
  area: string;
  address: string;
  campusLandmark: string;
  cuisine: string;
  dietaryTags: string[];
  budgetTier: string;
  distanceKm: number;
  distanceRing: number;
  walkMinutes: number;
  signatureDish: string;
  signaturePriceRm: number;
  avgPriceRm: number;
  offerNote: string;
  soloFriendly: boolean;
  maxPartySize: number;
  vibeNote: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  imageUrl?: string | null;
  active: boolean;
  approved: boolean;
  quotas: Array<{
    mealSlot: string;
    isOpen: boolean;
    seatsTotal: number;
    seatsRemaining: number;
    maxDiscount: number;
  }>;
}): VendorDTO {
  const quotas = makeQuotas();
  for (const q of v.quotas) {
    const slot = q.mealSlot as MealSlot;
    if (MEAL_SLOT_IDS.includes(slot)) {
      quotas[slot] = {
        enabled: q.isOpen,
        totalTables: q.seatsTotal,
        remainingTables: q.seatsRemaining,
        maxDiscount: clampDiscount(q.maxDiscount),
      };
    }
  }

  return {
    id: v.id,
    name: v.name,
    area: v.area as SunwayArea,
    address: v.address,
    cuisine: v.cuisine,
    budgetTier: (v.budgetTier as VendorDTO["budgetTier"]) || deriveBudgetTier(v.avgPriceRm),
    distanceKm: v.distanceKm,
    distanceRing: (v.distanceRing as VendorDTO["distanceRing"]) || deriveDistanceRing(v.distanceKm),
    walkMinutes: v.walkMinutes,
    dietaryTags: v.dietaryTags as DietaryTag[],
    avgPriceRm: v.avgPriceRm,
    signatureDish: v.signatureDish,
    signaturePriceRm: v.signaturePriceRm,
    offerNote: v.offerNote,
    campusLandmark: v.campusLandmark,
    soloFriendly: v.soloFriendly,
    maxPartySize: v.maxPartySize,
    vibeNote: v.vibeNote,
    coords: { lat: v.lat, lng: v.lng },
    mapsUrl: v.mapsUrl,
    imageUrl: v.imageUrl || DEFAULT_VENDOR_IMAGE_URL,
    active: v.active,
    approved: v.approved,
    quotas,
  };
}

function formatBookingDTO(
  b: {
    id: string;
    code: string;
    qrToken: string;
    vendorId: string;
    mealSlot: string;
    partySize: number;
    discountPercent: number;
    estimatedSavedRm: number;
    etaMinutes: number;
    arriveBy: Date;
    latePingSent: boolean;
    latePingAt: Date | null;
    status: ApiBookingStatus | PrismaBookingStatus;
    noShowUndone: boolean;
    createdAt: Date;
    checkedInAt: Date | null;
  },
  vendor: {
    name: string;
    area: string;
    signatureDish: string;
    signaturePriceRm: number;
    imageUrl?: string | null;
  },
  student: { name: string; email: string }
): Booking {
  const createdMs = b.createdAt.getTime();
  return {
    id: b.id,
    vendorId: b.vendorId,
    vendorName: vendor.name,
    vendorArea: vendor.area as SunwayArea,
    vendorImageUrl: vendor.imageUrl || DEFAULT_VENDOR_IMAGE_URL,
    signatureDish: vendor.signatureDish,
    signaturePriceRm: vendor.signaturePriceRm,
    mealSlot: b.mealSlot as MealSlot,
    discountPercent: clampDiscount(b.discountPercent),
    partySize: b.partySize,
    mode: b.partySize > 1 ? "squad" : "solo",
    studentName: student.name,
    studentEmail: student.email,
    checkInCode: b.code,
    qrPayload: JSON.stringify({
      app: "spineat-sunway",
      bookingId: b.id,
      code: b.code,
      qrToken: b.qrToken,
      vendorId: b.vendorId,
      discount: b.discountPercent,
    }),
    status: toBookingStatus(b.status),
    etaMinutes: (b.etaMinutes === 15 || b.etaMinutes === 45 ? b.etaMinutes : 30) as EtaMinutes,
    latePingSent: b.latePingSent,
    latePingAt: b.latePingAt ? b.latePingAt.getTime() : undefined,
    noShowUndone: b.noShowUndone,
    createdAt: createdMs,
    graceCancelUntil: createdMs + GRACE_CANCEL_MS,
    arriveBy: b.arriveBy.getTime(),
    resolvedAt: b.checkedInAt ? b.checkedInAt.getTime() : undefined,
    estimatedSavedRm: b.estimatedSavedRm,
  };
}

function filterEligibleVendors(
  vendors: VendorDTO[],
  mealSlot: MealSlot,
  filters?: Partial<SpinFilters>,
  rejectedVendorIds: string[] = []
): VendorDTO[] {
  return vendors.filter((v) => {
    if (!v.active || !v.approved) return false;
    const quota = v.quotas[mealSlot];
    if (!quota || !quota.enabled || quota.remainingTables <= 0) return false;
    if (rejectedVendorIds.includes(v.id)) return false;

    if (filters?.dietary && filters.dietary.length > 0) {
      const hasAll = filters.dietary.every((tag) => v.dietaryTags.includes(tag));
      if (!hasAll) return false;
    }

    if (filters?.budget === "under-15" && v.avgPriceRm > 15) return false;
    if (filters?.budget === "15-30" && (v.avgPriceRm < 15 || v.avgPriceRm > 30)) {
      return false;
    }

    if (filters?.maxDistanceKm && v.distanceKm > filters.maxDistanceKm) {
      return false;
    }

    if (filters?.mode === "solo" && !v.soloFriendly) return false;
    if (filters?.partySize && v.maxPartySize < filters.partySize) return false;

    return true;
  });
}

function computeStudentStats(bookings: Booking[]): StudentStats {
  const checkedIn = bookings.filter((b) => b.status === "checked-in");
  const totalSavedRm = Number(
    checkedIn
      .reduce(
        (sum, b) =>
          sum +
          (b.estimatedSavedRm ??
            (b.signaturePriceRm * b.partySize * b.discountPercent) / 100),
        0
      )
      .toFixed(2)
  );
  const uniqueSpotsVisited = new Set(checkedIn.map((b) => b.vendorId)).size;

  let onTimeStreak = 0;
  const sorted = [...bookings].sort((a, b) => b.createdAt - a.createdAt);
  for (const b of sorted) {
    if (b.status === "checked-in") {
      onTimeStreak += 1;
    } else if (b.status === "no-show") {
      break;
    }
  }

  return {
    totalSavedRm,
    uniqueSpotsVisited,
    onTimeStreak,
    totalCheckIns: checkedIn.length,
  };
}

function computeVendorMetrics(
  vendor: VendorDTO,
  bookings: Booking[],
  activeSlot: MealSlot
): VendorMetrics {
  const upcomingTables = bookings.filter((b) => b.status === "active").length;
  const checkedIn = bookings.filter((b) => b.status === "checked-in");
  const noShows = bookings.filter((b) => b.status === "no-show");
  const resolvedCount = checkedIn.length + noShows.length;
  const showUpRatePct =
    resolvedCount === 0 ? 100 : Math.round((checkedIn.length / resolvedCount) * 100);
  const estimatedRevenueRm = Number(
    checkedIn
      .reduce((sum, b) => {
        const netFactor = 1 - b.discountPercent / 100;
        return sum + b.signaturePriceRm * b.partySize * netFactor;
      }, 0)
      .toFixed(2)
  );

  return {
    upcomingTables,
    checkedInCount: checkedIn.length,
    showUpRatePct,
    estimatedRevenueRm,
    seatsLeftForActiveSlot: vendor.quotas[activeSlot]?.remainingTables ?? 0,
  };
}

async function writeAuditLog(
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  meta: Record<string, unknown> = {}
) {
  const prisma = getPrisma();
  if (prisma) {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        targetType,
        targetId,
        meta: meta as object,
      },
    });
    return;
  }

  const db = getMemoryDb();
  db.auditLogs.unshift({
    id: generateId("AUD"),
    actorId,
    action,
    targetType,
    targetId,
    meta,
    createdAt: new Date(),
  });
}

// ============================================================================
// AUTH
// ============================================================================

export async function findUserWithHashByEmail(email: string): Promise<{
  user: AuthUserDTO;
  passwordHash: string;
} | null> {
  const normalized = email.trim().toLowerCase();
  const prisma = getPrisma();

  if (prisma) {
    const found = await prisma.user.findUnique({ where: { email: normalized } });
    if (!found) return null;
    return { user: toAuthUserDTO(found), passwordHash: found.passwordHash };
  }

  const db = getMemoryDb();
  const found = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (!found) return null;
  return { user: toAuthUserDTO(found), passwordHash: found.passwordHash };
}

export async function findUserById(id: string): Promise<AuthUserDTO | null> {
  const prisma = getPrisma();
  if (prisma) {
    const found = await prisma.user.findUnique({ where: { id } });
    return found ? toAuthUserDTO(found) : null;
  }

  const db = getMemoryDb();
  const found = db.users.find((u) => u.id === id);
  return found ? toAuthUserDTO(found) : null;
}

export async function registerUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: "STUDENT" | "VENDOR";
  campus?: string;
  vendorId?: string | null;
}): Promise<AuthUserDTO> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const campus = input.campus?.trim() || deriveCampusFromEmail(normalizedEmail);
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists.");
    }

    let linkedVendorId = input.vendorId ?? null;
    if (input.role === "VENDOR" && !linkedVendorId) {
      const firstVendor = await prisma.vendor.findFirst({ orderBy: { createdAt: "asc" } });
      linkedVendorId = firstVendor?.id ?? null;
    }

    const created = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash: input.passwordHash,
        role: input.role as PrismaUserRole,
        campus,
        verified: true,
        trustScore: 100,
        vendorId: linkedVendorId,
      },
    });

    await prisma.trustEvent.create({
      data: {
        userId: created.id,
        delta: 0,
        reason: "Account verified — starting Trust Score 100",
      },
    });

    return toAuthUserDTO(created);
  }

  const db = getMemoryDb();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const linkedVendorId =
    input.role === "VENDOR"
      ? input.vendorId || db.vendors[0]?.id || null
      : null;

  const created = {
    id: generateId("USR"),
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash: input.passwordHash,
    role: input.role as UserRole,
    campus,
    verified: true,
    trustScore: 100,
    cooldownUntil: null,
    vendorId: linkedVendorId,
    createdAt: new Date(),
  };

  db.users.push(created);
  db.trustEvents.unshift({
    id: generateId("EVT"),
    userId: created.id,
    delta: 0,
    reason: "Account verified — starting Trust Score 100",
    bookingId: null,
    createdAt: new Date(),
  });

  return toAuthUserDTO(created);
}

// ============================================================================
// STUDENT
// ============================================================================

export async function getStudentBootstrap(
  userId: string,
  filters?: Partial<SpinFilters>,
  slotOverride?: MealSlot
): Promise<StudentBootstrapResponse> {
  const mealSlot = slotOverride ?? getCurrentMealSlot();
  const dateKey = getTodayDateKey();
  const now = Date.now();
  const prisma = getPrisma();

  let user: AuthUserDTO | null = null;
  let allVendors: VendorDTO[] = [];
  let bookings: Booking[] = [];
  let trustEvents: TrustEvent[] = [];
  let sessionDto: SpinSessionDTO;

  if (prisma) {
    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) throw new ApiError(404, "User not found");
    user = toAuthUserDTO(dbUser);

    const dbVendors = await prisma.vendor.findMany({
      include: { quotas: true },
      orderBy: { distanceKm: "asc" },
    });
    allVendors = dbVendors.map(mapPrismaVendor);
    const vendorMap = new Map(allVendors.map((v) => [v.id, v]));

    const dbBookings = await prisma.booking.findMany({
      where: { userId },
      include: { vendor: true },
      orderBy: { createdAt: "desc" },
    });
    bookings = dbBookings.map((b) =>
      formatBookingDTO(b, b.vendor, { name: dbUser.name, email: dbUser.email })
    );

    const dbTrustEvents = await prisma.trustEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    trustEvents = dbTrustEvents.map((e) => ({
      id: e.id,
      delta: e.delta,
      reason: e.reason,
      bookingId: e.bookingId,
      timestamp: e.createdAt.getTime(),
      resultingScore: dbUser.trustScore,
    }));

    let dbSession = await prisma.spinSession.findUnique({
      where: { userId_dateKey_mealSlot: { userId, dateKey, mealSlot } },
    });
    if (!dbSession) {
      dbSession = await prisma.spinSession.create({
        data: {
          userId,
          dateKey,
          mealSlot,
          attemptsUsed: 0,
          rejectedVendorIds: [],
          locked: false,
        },
      });
    }

    // Clear expired pending selection if window elapsed
    let pendingVendorId = dbSession.pendingVendorId;
    let pendingDiscount = dbSession.pendingDiscount
      ? clampDiscount(dbSession.pendingDiscount)
      : null;
    let pendingExpiresAt = dbSession.pendingExpiresAt
      ? dbSession.pendingExpiresAt.getTime()
      : null;
    const rejectedVendorIds = [...dbSession.rejectedVendorIds];
    let locked = dbSession.locked;

    if (pendingVendorId && pendingExpiresAt && pendingExpiresAt < now) {
      if (!rejectedVendorIds.includes(pendingVendorId)) {
        rejectedVendorIds.push(pendingVendorId);
      }
      pendingVendorId = null;
      pendingDiscount = null;
      pendingExpiresAt = null;
      locked = dbSession.attemptsUsed >= 3;
      await prisma.spinSession.update({
        where: { id: dbSession.id },
        data: {
          pendingVendorId: null,
          pendingDiscount: null,
          pendingExpiresAt: null,
          rejectedVendorIds,
          locked,
        },
      });
    }

    sessionDto = {
      id: dbSession.id,
      dateKey,
      mealSlot,
      attemptsUsed: dbSession.attemptsUsed,
      rejectedVendorIds,
      currentResultVendorId: pendingVendorId,
      resultExpiresAt: pendingExpiresAt,
      lockedOut: locked,
      activeBookingId: dbSession.bookingId,
      pendingDiscount,
      pendingVendor: pendingVendorId ? vendorMap.get(pendingVendorId) ?? null : null,
    };
  } else {
    const db = getMemoryDb();
    const memUser = db.users.find((u) => u.id === userId);
    if (!memUser) throw new ApiError(404, "User not found");
    user = toAuthUserDTO(memUser);

    allVendors = [...db.vendors].sort((a, b) => a.distanceKm - b.distanceKm);
    const vendorMap = new Map(allVendors.map((v) => [v.id, v]));

    bookings = db.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((b) => {
        const v = vendorMap.get(b.vendorId);
        return formatBookingDTO(
          b,
          {
            name: v?.name ?? "Sunway Eatery",
            area: v?.area ?? "Bandar Sunway",
            signatureDish: v?.signatureDish ?? "Signature Meal",
            signaturePriceRm: v?.signaturePriceRm ?? 15,
            imageUrl: v?.imageUrl ?? DEFAULT_VENDOR_IMAGE_URL,
          },
          { name: memUser.name, email: memUser.email }
        );
      });

    trustEvents = db.trustEvents
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 25)
      .map((e) => ({
        id: e.id,
        delta: e.delta,
        reason: e.reason,
        bookingId: e.bookingId,
        timestamp: e.createdAt.getTime(),
        resultingScore: memUser.trustScore,
      }));

    let memSession = db.spinSessions.find(
      (s) => s.userId === userId && s.dateKey === dateKey && s.mealSlot === mealSlot
    );
    if (!memSession) {
      memSession = {
        id: generateId("SPIN"),
        userId,
        dateKey,
        mealSlot,
        attemptsUsed: 0,
        rejectedVendorIds: [],
        pendingVendorId: null,
        pendingDiscount: null,
        pendingExpiresAt: null,
        locked: false,
        bookingId: null,
      };
      db.spinSessions.push(memSession);
    }

    if (
      memSession.pendingVendorId &&
      memSession.pendingExpiresAt &&
      memSession.pendingExpiresAt.getTime() < now
    ) {
      if (!memSession.rejectedVendorIds.includes(memSession.pendingVendorId)) {
        memSession.rejectedVendorIds.push(memSession.pendingVendorId);
      }
      memSession.pendingVendorId = null;
      memSession.pendingDiscount = null;
      memSession.pendingExpiresAt = null;
      if (memSession.attemptsUsed >= 3) memSession.locked = true;
    }

    sessionDto = {
      id: memSession.id,
      dateKey,
      mealSlot,
      attemptsUsed: memSession.attemptsUsed,
      rejectedVendorIds: [...memSession.rejectedVendorIds],
      currentResultVendorId: memSession.pendingVendorId,
      resultExpiresAt: memSession.pendingExpiresAt
        ? memSession.pendingExpiresAt.getTime()
        : null,
      lockedOut: memSession.locked,
      activeBookingId: memSession.bookingId,
      pendingDiscount: memSession.pendingDiscount,
      pendingVendor: memSession.pendingVendorId
        ? vendorMap.get(memSession.pendingVendorId) ?? null
        : null,
    };
  }

  const activeBooking = bookings.find((b) => b.status === "active") ?? null;
  const eligibleVendors = filterEligibleVendors(
    allVendors,
    mealSlot,
    filters,
    sessionDto.rejectedVendorIds
  );

  const inCooldown =
    user.trustScore < 80 ||
    (user.cooldownUntil !== null && new Date(user.cooldownUntil).getTime() > now);

  const nextDiscount = inCooldown
    ? null
    : getDiscountForAttempt(sessionDto.attemptsUsed, user.trustScore);

  return {
    user,
    currentMealSlot: mealSlot,
    dateKey,
    session: sessionDto,
    activeBooking,
    bookings,
    trustEvents,
    stats: computeStudentStats(bookings),
    eligibleVendors,
    allVendors: allVendors.filter((v) => v.active && v.approved),
    nextDiscount,
  };
}

export async function spinWheel(
  userId: string,
  input: { mealSlot?: MealSlot; filters?: Partial<SpinFilters> }
): Promise<SpinResponse> {
  const mealSlot = input.mealSlot ?? getCurrentMealSlot();
  const bootstrap = await getStudentBootstrap(userId, input.filters, mealSlot);
  const now = Date.now();

  if (bootstrap.activeBooking) {
    throw new ApiError(
      409,
      "You already have an active booking. Check in or cancel it before spinning again."
    );
  }

  if (
    bootstrap.user.trustScore < 80 ||
    (bootstrap.user.cooldownUntil &&
      new Date(bootstrap.user.cooldownUntil).getTime() > now)
  ) {
    throw new ApiError(
      403,
      "Your account is in cooldown (Trust Score below 80). Discounts unlock once Trust Score recovers."
    );
  }

  if (bootstrap.session.lockedOut || bootstrap.session.attemptsUsed >= 3) {
    throw new ApiError(
      400,
      "All 3 spin attempts used for this meal slot. Come back for the next meal slot."
    );
  }

  if (bootstrap.eligibleVendors.length === 0) {
    throw new ApiError(
      404,
      "No eligible eateries match your filters for this meal slot. Try widening distance or dietary filters."
    );
  }

  const baseDiscount = getDiscountForAttempt(
    bootstrap.session.attemptsUsed,
    bootstrap.user.trustScore
  );
  if (!baseDiscount) {
    throw new ApiError(400, "No spin discount available for this attempt.");
  }

  const chosen =
    bootstrap.eligibleVendors[
      Math.floor(Math.random() * bootstrap.eligibleVendors.length)
    ];
  const vendorMax = chosen.quotas[mealSlot]?.maxDiscount ?? 20;
  const discountPercent = clampDiscount(Math.min(baseDiscount, vendorMax));
  const nextAttempts = bootstrap.session.attemptsUsed + 1;
  const pendingExpiresAt = new Date(now + DECISION_WINDOW_MS);

  const prisma = getPrisma();
  if (prisma) {
    await prisma.spinSession.update({
      where: { id: bootstrap.session.id },
      data: {
        attemptsUsed: nextAttempts,
        pendingVendorId: chosen.id,
        pendingDiscount: discountPercent,
        pendingExpiresAt,
      },
    });
  } else {
    const db = getMemoryDb();
    const s = db.spinSessions.find((item) => item.id === bootstrap.session.id);
    if (s) {
      s.attemptsUsed = nextAttempts;
      s.pendingVendorId = chosen.id;
      s.pendingDiscount = discountPercent;
      s.pendingExpiresAt = pendingExpiresAt;
    }
  }

  const updatedSession: SpinSessionDTO = {
    ...bootstrap.session,
    attemptsUsed: nextAttempts,
    currentResultVendorId: chosen.id,
    resultExpiresAt: pendingExpiresAt.getTime(),
    pendingDiscount: discountPercent,
    pendingVendor: chosen,
  };

  return {
    session: updatedSession,
    vendor: chosen,
    discountPercent,
    pendingExpiresAt: pendingExpiresAt.getTime(),
    remainingAttempts: Math.max(0, 3 - nextAttempts),
  };
}

export async function rejectSpin(
  userId: string,
  input: { mealSlot?: MealSlot }
): Promise<SpinSessionDTO> {
  const mealSlot = input.mealSlot ?? getCurrentMealSlot();
  const dateKey = getTodayDateKey();
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.spinSession.findUnique({
      where: { userId_dateKey_mealSlot: { userId, dateKey, mealSlot } },
    });
    if (!existing) {
      throw new ApiError(404, "No active spin session for this meal slot.");
    }

    const rejected = [...existing.rejectedVendorIds];
    if (existing.pendingVendorId && !rejected.includes(existing.pendingVendorId)) {
      rejected.push(existing.pendingVendorId);
    }
    const locked = existing.attemptsUsed >= 3;

    const updated = await prisma.spinSession.update({
      where: { id: existing.id },
      data: {
        rejectedVendorIds: rejected,
        pendingVendorId: null,
        pendingDiscount: null,
        pendingExpiresAt: null,
        locked,
      },
    });

    return {
      id: updated.id,
      dateKey,
      mealSlot,
      attemptsUsed: updated.attemptsUsed,
      rejectedVendorIds: updated.rejectedVendorIds,
      currentResultVendorId: null,
      resultExpiresAt: null,
      lockedOut: updated.locked,
      activeBookingId: updated.bookingId,
      pendingDiscount: null,
      pendingVendor: null,
    };
  }

  const db = getMemoryDb();
  const s = db.spinSessions.find(
    (item) =>
      item.userId === userId && item.dateKey === dateKey && item.mealSlot === mealSlot
  );
  if (!s) {
    throw new ApiError(404, "No active spin session for this meal slot.");
  }

  if (s.pendingVendorId && !s.rejectedVendorIds.includes(s.pendingVendorId)) {
    s.rejectedVendorIds.push(s.pendingVendorId);
  }
  s.pendingVendorId = null;
  s.pendingDiscount = null;
  s.pendingExpiresAt = null;
  if (s.attemptsUsed >= 3) s.locked = true;

  return {
    id: s.id,
    dateKey,
    mealSlot,
    attemptsUsed: s.attemptsUsed,
    rejectedVendorIds: [...s.rejectedVendorIds],
    currentResultVendorId: null,
    resultExpiresAt: null,
    lockedOut: s.locked,
    activeBookingId: s.bookingId,
    pendingDiscount: null,
    pendingVendor: null,
  };
}

export async function createBooking(
  userId: string,
  input: {
    mealSlot?: MealSlot;
    vendorId?: string;
    partySize: number;
    etaMinutes: EtaMinutes;
  }
): Promise<{ booking: Booking; session: SpinSessionDTO }> {
  const mealSlot = input.mealSlot ?? getCurrentMealSlot();
  const dateKey = getTodayDateKey();
  const bootstrap = await getStudentBootstrap(userId, undefined, mealSlot);

  if (bootstrap.activeBooking) {
    throw new ApiError(409, "You already have an active booking.");
  }

  const targetVendorId = input.vendorId ?? bootstrap.session.currentResultVendorId;
  if (!targetVendorId) {
    throw new ApiError(400, "No pending spin result to confirm. Spin the wheel first.");
  }

  const lockAcquired = await acquireSeatLock(targetVendorId, mealSlot);
  if (!lockAcquired) {
    throw new ApiError(
      409,
      "Another student is locking the last table right now. Please retry in a second."
    );
  }

  try {
    const discountPercent =
      bootstrap.session.pendingDiscount ??
      getDiscountForAttempt(
        Math.max(0, bootstrap.session.attemptsUsed - 1),
        bootstrap.user.trustScore
      ) ??
      10;

    const now = new Date();
    const arriveBy = new Date(now.getTime() + input.etaMinutes * 60 * 1000);
    const code = generateFourDigitCode();
    const bookingId = generateId("BK");
    const qrToken = `MW-QR-${bookingId}-${code}`;
    const prisma = getPrisma();

    if (prisma) {
      const vendor = await prisma.vendor.findUnique({
        where: { id: targetVendorId },
        include: { quotas: true },
      });
      if (!vendor || !vendor.active || !vendor.approved) {
        throw new ApiError(404, "Selected eatery is currently unavailable.");
      }

      const quota = vendor.quotas.find((q) => q.mealSlot === mealSlot);
      if (!quota || !quota.isOpen || quota.seatsRemaining <= 0) {
        throw new ApiError(409, "Sorry, tables for this meal slot just sold out.");
      }

      const estimatedSavedRm = Number(
        ((vendor.signaturePriceRm * input.partySize * discountPercent) / 100).toFixed(2)
      );

      const created = await prisma.$transaction(async (tx) => {
        await tx.vendorQuota.update({
          where: { id: quota.id },
          data: { seatsRemaining: { decrement: 1 } },
        });

        const booking = await tx.booking.create({
          data: {
            id: bookingId,
            code,
            qrToken,
            userId,
            vendorId: vendor.id,
            mealSlot,
            partySize: input.partySize,
            discountPercent,
            estimatedSavedRm,
            etaMinutes: input.etaMinutes,
            arriveBy,
            status: PrismaBookingStatus.ACTIVE,
          },
        });

        await tx.spinSession.update({
          where: { id: bootstrap.session.id },
          data: {
            pendingVendorId: null,
            pendingDiscount: null,
            pendingExpiresAt: null,
            bookingId: booking.id,
          },
        });

        return booking;
      });

      const bookingDto = formatBookingDTO(created, vendor, {
        name: bootstrap.user.name,
        email: bootstrap.user.email,
      });

      return {
        booking: bookingDto,
        session: {
          ...bootstrap.session,
          currentResultVendorId: null,
          resultExpiresAt: null,
          pendingDiscount: null,
          pendingVendor: null,
          activeBookingId: bookingDto.id,
        },
      };
    }

    // Memory preview fallback
    const db = getMemoryDb();
    const vendor = db.vendors.find((v) => v.id === targetVendorId);
    if (!vendor || !vendor.active || !vendor.approved) {
      throw new ApiError(404, "Selected eatery is currently unavailable.");
    }

    const quota = vendor.quotas[mealSlot];
    if (!quota || !quota.enabled || quota.remainingTables <= 0) {
      throw new ApiError(409, "Sorry, tables for this meal slot just sold out.");
    }

    quota.remainingTables = Math.max(0, quota.remainingTables - 1);
    const estimatedSavedRm = Number(
      ((vendor.signaturePriceRm * input.partySize * discountPercent) / 100).toFixed(2)
    );

    const created = {
      id: bookingId,
      code,
      qrToken,
      userId,
      vendorId: vendor.id,
      mealSlot,
      partySize: input.partySize,
      discountPercent,
      estimatedSavedRm,
      etaMinutes: input.etaMinutes,
      arriveBy,
      latePingSent: false,
      latePingAt: null,
      status: "ACTIVE" as ApiBookingStatus,
      noShowUndone: false,
      createdAt: now,
      checkedInAt: null,
    };
    db.bookings.unshift(created);

    const session = db.spinSessions.find(
      (s) => s.userId === userId && s.dateKey === dateKey && s.mealSlot === mealSlot
    );
    if (session) {
      session.pendingVendorId = null;
      session.pendingDiscount = null;
      session.pendingExpiresAt = null;
      session.bookingId = created.id;
    }

    const bookingDto = formatBookingDTO(created, vendor, {
      name: bootstrap.user.name,
      email: bootstrap.user.email,
    });

    return {
      booking: bookingDto,
      session: {
        ...bootstrap.session,
        currentResultVendorId: null,
        resultExpiresAt: null,
        pendingDiscount: null,
        pendingVendor: null,
        activeBookingId: bookingDto.id,
      },
    };
  } finally {
    await releaseSeatLock(targetVendorId, mealSlot);
  }
}

export async function cancelBooking(
  userId: string,
  bookingId: string
): Promise<{ booking: Booking; trustDelta: number; trustScore: number }> {
  const now = Date.now();
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vendor: true, user: true },
    });
    if (!existing || existing.userId !== userId) {
      throw new ApiError(404, "Booking not found.");
    }
    if (existing.status !== PrismaBookingStatus.ACTIVE) {
      throw new ApiError(400, "Only active bookings can be cancelled.");
    }

    const withinGrace = now <= existing.createdAt.getTime() + GRACE_CANCEL_MS;
    const trustDelta = withinGrace ? 0 : -5;
    const newTrust = clampTrust(existing.user.trustScore + trustDelta);
    const cooldownUntil =
      newTrust < 80 ? new Date(now + COOLDOWN_MS) : existing.user.cooldownUntil;

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { status: PrismaBookingStatus.CANCELLED },
      });

      await tx.vendorQuota.updateMany({
        where: { vendorId: existing.vendorId, mealSlot: existing.mealSlot },
        data: { seatsRemaining: { increment: 1 } },
      });

      await tx.user.update({
        where: { id: userId },
        data: { trustScore: newTrust, cooldownUntil },
      });

      await tx.trustEvent.create({
        data: {
          userId,
          delta: trustDelta,
          reason: withinGrace
            ? `Cancelled within 10-min grace window at ${existing.vendor.name}`
            : `Late cancellation after 10-min grace window at ${existing.vendor.name}`,
          bookingId,
        },
      });

      return b;
    });

    return {
      booking: formatBookingDTO(updated, existing.vendor, existing.user),
      trustDelta,
      trustScore: newTrust,
    };
  }

  const db = getMemoryDb();
  const existing = db.bookings.find((b) => b.id === bookingId && b.userId === userId);
  if (!existing) throw new ApiError(404, "Booking not found.");
  if (existing.status !== "ACTIVE") {
    throw new ApiError(400, "Only active bookings can be cancelled.");
  }

  const user = db.users.find((u) => u.id === userId)!;
  const vendor = db.vendors.find((v) => v.id === existing.vendorId)!;
  const withinGrace = now <= existing.createdAt.getTime() + GRACE_CANCEL_MS;
  const trustDelta = withinGrace ? 0 : -5;

  existing.status = "CANCELLED";
  const quota = vendor.quotas[existing.mealSlot];
  if (quota) {
    quota.remainingTables = Math.min(quota.totalTables, quota.remainingTables + 1);
  }

  user.trustScore = clampTrust(user.trustScore + trustDelta);
  if (user.trustScore < 80) {
    user.cooldownUntil = new Date(now + COOLDOWN_MS);
  }

  db.trustEvents.unshift({
    id: generateId("EVT"),
    userId,
    delta: trustDelta,
    reason: withinGrace
      ? `Cancelled within 10-min grace window at ${vendor.name}`
      : `Late cancellation after 10-min grace window at ${vendor.name}`,
    bookingId,
    createdAt: new Date(),
  });

  return {
    booking: formatBookingDTO(existing, vendor, user),
    trustDelta,
    trustScore: user.trustScore,
  };
}

export async function sendLatePing(
  userId: string,
  bookingId: string
): Promise<Booking> {
  const now = new Date();
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vendor: true, user: true },
    });
    if (!existing || existing.userId !== userId) {
      throw new ApiError(404, "Booking not found.");
    }
    if (existing.status !== PrismaBookingStatus.ACTIVE) {
      throw new ApiError(400, "Only active bookings can send a running-late ping.");
    }
    if (existing.latePingSent) {
      throw new ApiError(409, "Running-late extension has already been used for this booking.");
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        latePingSent: true,
        latePingAt: now,
        arriveBy: new Date(existing.arriveBy.getTime() + RUNNING_LATE_EXTENSION_MS),
      },
    });

    return formatBookingDTO(updated, existing.vendor, existing.user);
  }

  const db = getMemoryDb();
  const existing = db.bookings.find((b) => b.id === bookingId && b.userId === userId);
  if (!existing) throw new ApiError(404, "Booking not found.");
  if (existing.status !== "ACTIVE") {
    throw new ApiError(400, "Only active bookings can send a running-late ping.");
  }
  if (existing.latePingSent) {
    throw new ApiError(409, "Running-late extension has already been used for this booking.");
  }

  existing.latePingSent = true;
  existing.latePingAt = now;
  existing.arriveBy = new Date(existing.arriveBy.getTime() + RUNNING_LATE_EXTENSION_MS);

  const user = db.users.find((u) => u.id === userId)!;
  const vendor = db.vendors.find((v) => v.id === existing.vendorId)!;
  return formatBookingDTO(existing, vendor, user);
}

// ============================================================================
// VENDOR
// ============================================================================

function resolveTargetVendorId(
  role: UserRole,
  actorVendorId: string | null,
  requestedVendorId?: string
): string | null {
  if (role === "ADMIN") {
    return requestedVendorId || actorVendorId || null;
  }
  // VENDOR is strictly bound to their own vendorId
  return actorVendorId;
}

export async function getVendorDashboard(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  requestedVendorId?: string,
  requestedSlot?: MealSlot
): Promise<VendorDashboardResponse> {
  const activeSlot = requestedSlot ?? getCurrentMealSlot();
  const targetVendorId = resolveTargetVendorId(role, actorVendorId, requestedVendorId);
  const prisma = getPrisma();

  if (prisma) {
    const actor = await prisma.user.findUnique({ where: { id: actorId } });
    if (!actor) throw new ApiError(404, "User not found.");

    const dbVendors = await prisma.vendor.findMany({
      include: { quotas: true },
      orderBy: { name: "asc" },
    });
    const allVendors = dbVendors.map(mapPrismaVendor);
    const vendor =
      (targetVendorId ? allVendors.find((v) => v.id === targetVendorId) : null) ??
      allVendors[0];
    if (!vendor) throw new ApiError(404, "No vendor outlet found.");

    const dbBookings = await prisma.booking.findMany({
      where: { vendorId: vendor.id },
      include: { user: true, vendor: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const bookings = dbBookings.map((b) =>
      formatBookingDTO(b, b.vendor, b.user)
    );

    return {
      user: toAuthUserDTO(actor),
      vendor,
      vendors: role === "ADMIN" ? allVendors : [vendor],
      activeSlot,
      metrics: computeVendorMetrics(vendor, bookings, activeSlot),
      bookings,
    };
  }

  const db = getMemoryDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) throw new ApiError(404, "User not found.");

  const allVendors = [...db.vendors].sort((a, b) => a.name.localeCompare(b.name));
  const vendor =
    (targetVendorId ? allVendors.find((v) => v.id === targetVendorId) : null) ??
    allVendors[0];
  if (!vendor) throw new ApiError(404, "No vendor outlet found.");

  const userMap = new Map(db.users.map((u) => [u.id, u]));
  const bookings = db.bookings
    .filter((b) => b.vendorId === vendor.id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((b) => {
      const st = userMap.get(b.userId) ?? { name: "Student", email: "student@sunway.edu.my" };
      return formatBookingDTO(b, vendor, st);
    });

  return {
    user: toAuthUserDTO(actor),
    vendor,
    vendors: role === "ADMIN" ? allVendors : [vendor],
    activeSlot,
    metrics: computeVendorMetrics(vendor, bookings, activeSlot),
    bookings,
  };
}

function parseCheckInInput(raw: string): {
  code?: string;
  bookingId?: string;
  qrToken?: string;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        code?: string;
        bookingId?: string;
        qrToken?: string;
      };
      return {
        code: parsed.code?.trim(),
        bookingId: parsed.bookingId?.trim(),
        qrToken: parsed.qrToken?.trim(),
      };
    } catch {
      // fall through
    }
  }
  return { code: trimmed, bookingId: trimmed, qrToken: trimmed };
}

export async function vendorCheckIn(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  input: { codeOrToken: string; vendorId?: string }
): Promise<{ booking: Booking; studentTrustScore: number }> {
  const targetVendorId = resolveTargetVendorId(role, actorVendorId, input.vendorId);
  const parsed = parseCheckInInput(input.codeOrToken);
  const now = new Date();
  const prisma = getPrisma();

  if (prisma) {
    const match = await prisma.booking.findFirst({
      where: {
        status: PrismaBookingStatus.ACTIVE,
        ...(targetVendorId ? { vendorId: targetVendorId } : {}),
        OR: [
          ...(parsed.code ? [{ code: parsed.code }] : []),
          ...(parsed.bookingId ? [{ id: parsed.bookingId }] : []),
          ...(parsed.qrToken ? [{ qrToken: parsed.qrToken }] : []),
        ],
      },
      include: { vendor: true, user: true },
    });

    if (!match) {
      throw new ApiError(404, "No active booking matches that 4-digit code or QR pass.");
    }

    const newTrust = clampTrust(match.user.trustScore + 2);
    const delta = newTrust - match.user.trustScore;

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: match.id },
        data: { status: PrismaBookingStatus.CHECKED_IN, checkedInAt: now },
      });

      await tx.user.update({
        where: { id: match.userId },
        data: {
          trustScore: newTrust,
          cooldownUntil: newTrust >= 80 ? null : match.user.cooldownUntil,
        },
      });

      await tx.trustEvent.create({
        data: {
          userId: match.userId,
          delta,
          reason:
            delta > 0
              ? `Checked in on time at ${match.vendor.name} (+${delta})`
              : `Checked in on time at ${match.vendor.name} (max 100)`,
          bookingId: match.id,
        },
      });

      return b;
    });

    await writeAuditLog(actorId, "VENDOR_CHECKIN", "BOOKING", match.id, {
      vendorId: match.vendorId,
      code: match.code,
    });

    return {
      booking: formatBookingDTO(updated, match.vendor, match.user),
      studentTrustScore: newTrust,
    };
  }

  const db = getMemoryDb();
  const match = db.bookings.find(
    (b) =>
      b.status === "ACTIVE" &&
      (!targetVendorId || b.vendorId === targetVendorId) &&
      (b.code === parsed.code ||
        b.id === parsed.bookingId ||
        b.qrToken === parsed.qrToken)
  );
  if (!match) {
    throw new ApiError(404, "No active booking matches that 4-digit code or QR pass.");
  }

  const student = db.users.find((u) => u.id === match.userId)!;
  const vendor = db.vendors.find((v) => v.id === match.vendorId)!;
  const prevTrust = student.trustScore;
  const newTrust = clampTrust(prevTrust + 2);
  const delta = newTrust - prevTrust;

  match.status = "CHECKED_IN";
  match.checkedInAt = now;
  student.trustScore = newTrust;
  if (newTrust >= 80) student.cooldownUntil = null;

  db.trustEvents.unshift({
    id: generateId("EVT"),
    userId: student.id,
    delta,
    reason:
      delta > 0
        ? `Checked in on time at ${vendor.name} (+${delta})`
        : `Checked in on time at ${vendor.name} (max 100)`,
    bookingId: match.id,
    createdAt: now,
  });

  await writeAuditLog(actorId, "VENDOR_CHECKIN", "BOOKING", match.id, {
    vendorId: match.vendorId,
    code: match.code,
  });

  return {
    booking: formatBookingDTO(match, vendor, student),
    studentTrustScore: newTrust,
  };
}

export async function vendorMarkNoShow(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  bookingId: string
): Promise<{ booking: Booking; studentTrustScore: number }> {
  const now = Date.now();
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vendor: true, user: true },
    });
    if (!existing) throw new ApiError(404, "Booking not found.");
    if (role !== "ADMIN" && actorVendorId && existing.vendorId !== actorVendorId) {
      throw new ApiError(403, "Forbidden: booking belongs to another outlet.");
    }
    if (existing.status !== PrismaBookingStatus.ACTIVE) {
      throw new ApiError(400, "Only active bookings can be marked as no-show.");
    }

    const newTrust = clampTrust(existing.user.trustScore - 10);
    const cooldownUntil =
      newTrust < 80 ? new Date(now + COOLDOWN_MS) : existing.user.cooldownUntil;

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { status: PrismaBookingStatus.NO_SHOW },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: { trustScore: newTrust, cooldownUntil },
      });

      await tx.trustEvent.create({
        data: {
          userId: existing.userId,
          delta: -10,
          reason: `Marked no-show by ${existing.vendor.name}`,
          bookingId,
        },
      });

      return b;
    });

    await writeAuditLog(actorId, "VENDOR_NOSHOW", "BOOKING", bookingId, {
      vendorId: existing.vendorId,
      studentTrustScore: newTrust,
    });

    return {
      booking: formatBookingDTO(updated, existing.vendor, existing.user),
      studentTrustScore: newTrust,
    };
  }

  const db = getMemoryDb();
  const existing = db.bookings.find((b) => b.id === bookingId);
  if (!existing) throw new ApiError(404, "Booking not found.");
  if (role !== "ADMIN" && actorVendorId && existing.vendorId !== actorVendorId) {
    throw new ApiError(403, "Forbidden: booking belongs to another outlet.");
  }
  if (existing.status !== "ACTIVE") {
    throw new ApiError(400, "Only active bookings can be marked as no-show.");
  }

  const student = db.users.find((u) => u.id === existing.userId)!;
  const vendor = db.vendors.find((v) => v.id === existing.vendorId)!;

  existing.status = "NO_SHOW";
  student.trustScore = clampTrust(student.trustScore - 10);
  if (student.trustScore < 80) {
    student.cooldownUntil = new Date(now + COOLDOWN_MS);
  }

  db.trustEvents.unshift({
    id: generateId("EVT"),
    userId: student.id,
    delta: -10,
    reason: `Marked no-show by ${vendor.name}`,
    bookingId,
    createdAt: new Date(),
  });

  await writeAuditLog(actorId, "VENDOR_NOSHOW", "BOOKING", bookingId, {
    vendorId: existing.vendorId,
    studentTrustScore: student.trustScore,
  });

  return {
    booking: formatBookingDTO(existing, vendor, student),
    studentTrustScore: student.trustScore,
  };
}

export async function vendorUndoNoShow(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  bookingId: string
): Promise<{ booking: Booking; studentTrustScore: number }> {
  const now = new Date();
  const prisma = getPrisma();

  if (prisma) {
    const existing = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { vendor: true, user: true },
    });
    if (!existing) throw new ApiError(404, "Booking not found.");
    if (role !== "ADMIN" && actorVendorId && existing.vendorId !== actorVendorId) {
      throw new ApiError(403, "Forbidden: booking belongs to another outlet.");
    }
    if (existing.status !== PrismaBookingStatus.NO_SHOW || existing.noShowUndone) {
      throw new ApiError(400, "Only unresolved no-show bookings can be undone.");
    }

    const newTrust = clampTrust(existing.user.trustScore + 10);

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: PrismaBookingStatus.CHECKED_IN,
          noShowUndone: true,
          checkedInAt: now,
        },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          trustScore: newTrust,
          cooldownUntil: newTrust >= 80 ? null : existing.user.cooldownUntil,
        },
      });

      await tx.trustEvent.create({
        data: {
          userId: existing.userId,
          delta: 10,
          reason: `No-show undone by ${existing.vendor.name} — checked in`,
          bookingId,
        },
      });

      return b;
    });

    await writeAuditLog(actorId, "VENDOR_UNDO_NOSHOW", "BOOKING", bookingId, {
      vendorId: existing.vendorId,
      studentTrustScore: newTrust,
    });

    return {
      booking: formatBookingDTO(updated, existing.vendor, existing.user),
      studentTrustScore: newTrust,
    };
  }

  const db = getMemoryDb();
  const existing = db.bookings.find((b) => b.id === bookingId);
  if (!existing) throw new ApiError(404, "Booking not found.");
  if (role !== "ADMIN" && actorVendorId && existing.vendorId !== actorVendorId) {
    throw new ApiError(403, "Forbidden: booking belongs to another outlet.");
  }
  if (existing.status !== "NO_SHOW" || existing.noShowUndone) {
    throw new ApiError(400, "Only unresolved no-show bookings can be undone.");
  }

  const student = db.users.find((u) => u.id === existing.userId)!;
  const vendor = db.vendors.find((v) => v.id === existing.vendorId)!;

  existing.status = "CHECKED_IN";
  existing.noShowUndone = true;
  existing.checkedInAt = now;
  student.trustScore = clampTrust(student.trustScore + 10);
  if (student.trustScore >= 80) student.cooldownUntil = null;

  db.trustEvents.unshift({
    id: generateId("EVT"),
    userId: student.id,
    delta: 10,
    reason: `No-show undone by ${vendor.name} — checked in`,
    bookingId,
    createdAt: now,
  });

  await writeAuditLog(actorId, "VENDOR_UNDO_NOSHOW", "BOOKING", bookingId, {
    vendorId: existing.vendorId,
    studentTrustScore: student.trustScore,
  });

  return {
    booking: formatBookingDTO(existing, vendor, student),
    studentTrustScore: student.trustScore,
  };
}

export async function vendorUpdateQuota(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  input: {
    vendorId?: string;
    mealSlot: MealSlot;
    enabled?: boolean;
    totalTables?: number;
    remainingTables?: number;
    maxDiscount?: DiscountPercent;
  }
): Promise<VendorDTO> {
  const targetVendorId = resolveTargetVendorId(role, actorVendorId, input.vendorId);
  if (!targetVendorId) throw new ApiError(400, "Vendor ID is required.");

  const prisma = getPrisma();
  if (prisma) {
    const existingQuota = await prisma.vendorQuota.findUnique({
      where: { vendorId_mealSlot: { vendorId: targetVendorId, mealSlot: input.mealSlot } },
    });
    if (!existingQuota) throw new ApiError(404, "Vendor meal-slot quota not found.");

    const nextTotal =
      typeof input.totalTables === "number"
        ? Math.max(0, Math.min(50, Math.round(input.totalTables)))
        : existingQuota.seatsTotal;
    const nextRemaining =
      typeof input.remainingTables === "number"
        ? Math.max(0, Math.min(nextTotal, Math.round(input.remainingTables)))
        : Math.min(nextTotal, existingQuota.seatsRemaining);

    await prisma.vendorQuota.update({
      where: { id: existingQuota.id },
      data: {
        isOpen: input.enabled ?? existingQuota.isOpen,
        seatsTotal: nextTotal,
        seatsRemaining: nextRemaining,
        maxDiscount: input.maxDiscount ?? existingQuota.maxDiscount,
      },
    });

    const updated = await prisma.vendor.findUnique({
      where: { id: targetVendorId },
      include: { quotas: true },
    });
    if (!updated) throw new ApiError(404, "Vendor not found.");

    await writeAuditLog(actorId, "VENDOR_UPDATE_QUOTA", "VENDOR", targetVendorId, {
      mealSlot: input.mealSlot,
      seatsTotal: nextTotal,
      seatsRemaining: nextRemaining,
    });

    return mapPrismaVendor(updated);
  }

  const db = getMemoryDb();
  const vendor = db.vendors.find((v) => v.id === targetVendorId);
  if (!vendor) throw new ApiError(404, "Vendor not found.");

  const q = vendor.quotas[input.mealSlot];
  const nextTotal =
    typeof input.totalTables === "number"
      ? Math.max(0, Math.min(50, Math.round(input.totalTables)))
      : q.totalTables;
  const nextRemaining =
    typeof input.remainingTables === "number"
      ? Math.max(0, Math.min(nextTotal, Math.round(input.remainingTables)))
      : Math.min(nextTotal, q.remainingTables);

  vendor.quotas[input.mealSlot] = {
    enabled: input.enabled ?? q.enabled,
    totalTables: nextTotal,
    remainingTables: nextRemaining,
    maxDiscount: input.maxDiscount ?? q.maxDiscount,
  };

  await writeAuditLog(actorId, "VENDOR_UPDATE_QUOTA", "VENDOR", targetVendorId, {
    mealSlot: input.mealSlot,
    seatsTotal: nextTotal,
    seatsRemaining: nextRemaining,
  });

  return vendor;
}

export async function vendorUpdateOffer(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  input: VendorOfferPatch & { vendorId?: string }
): Promise<VendorDTO> {
  const targetVendorId = resolveTargetVendorId(role, actorVendorId, input.vendorId);
  if (!targetVendorId) throw new ApiError(400, "Vendor ID is required.");

  const prisma = getPrisma();
  if (prisma) {
    const updated = await prisma.vendor.update({
      where: { id: targetVendorId },
      data: {
        ...(input.signatureDish !== undefined
          ? { signatureDish: input.signatureDish.trim() }
          : {}),
        ...(input.avgPriceRm !== undefined
          ? {
              avgPriceRm: input.avgPriceRm,
              budgetTier: deriveBudgetTier(input.avgPriceRm),
            }
          : {}),
        ...(input.signaturePriceRm !== undefined
          ? { signaturePriceRm: input.signaturePriceRm }
          : {}),
        ...(input.offerNote !== undefined
          ? { offerNote: input.offerNote.trim() }
          : {}),
      },
      include: { quotas: true },
    });

    await writeAuditLog(actorId, "VENDOR_UPDATE_OFFER", "VENDOR", targetVendorId, {
      signatureDish: updated.signatureDish,
      avgPriceRm: updated.avgPriceRm,
    });

    return mapPrismaVendor(updated);
  }

  const db = getMemoryDb();
  const vendor = db.vendors.find((v) => v.id === targetVendorId);
  if (!vendor) throw new ApiError(404, "Vendor not found.");

  if (input.signatureDish !== undefined) {
    vendor.signatureDish = input.signatureDish.trim();
  }
  if (input.avgPriceRm !== undefined) {
    vendor.avgPriceRm = input.avgPriceRm;
    vendor.budgetTier = deriveBudgetTier(input.avgPriceRm);
  }
  if (input.signaturePriceRm !== undefined) {
    vendor.signaturePriceRm = input.signaturePriceRm;
  }
  if (input.offerNote !== undefined) {
    vendor.offerNote = input.offerNote.trim();
  }

  await writeAuditLog(actorId, "VENDOR_UPDATE_OFFER", "VENDOR", targetVendorId, {
    signatureDish: vendor.signatureDish,
    avgPriceRm: vendor.avgPriceRm,
  });

  return vendor;
}

export async function vendorApplyPreset(
  actorId: string,
  role: UserRole,
  actorVendorId: string | null,
  input: { vendorId?: string; preset: VendorPreset }
): Promise<VendorDTO> {
  const targetVendorId = resolveTargetVendorId(role, actorVendorId, input.vendorId);
  if (!targetVendorId) throw new ApiError(400, "Vendor ID is required.");

  const buildPatch = (): Partial<Record<MealSlot, VendorQuota>> => {
    if (input.preset === "boost-offpeak") {
      return {
        tea: { enabled: true, totalTables: 12, remainingTables: 12, maxDiscount: 20 },
        supper: { enabled: true, totalTables: 10, remainingTables: 10, maxDiscount: 20 },
      };
    }
    if (input.preset === "cap-lunch") {
      return {
        lunch: { enabled: true, totalTables: 2, remainingTables: 2, maxDiscount: 10 },
      };
    }
    // pause-all
    return {
      breakfast: { enabled: false, totalTables: 0, remainingTables: 0, maxDiscount: 20 },
      lunch: { enabled: false, totalTables: 0, remainingTables: 0, maxDiscount: 20 },
      tea: { enabled: false, totalTables: 0, remainingTables: 0, maxDiscount: 20 },
      dinner: { enabled: false, totalTables: 0, remainingTables: 0, maxDiscount: 20 },
      supper: { enabled: false, totalTables: 0, remainingTables: 0, maxDiscount: 20 },
    };
  };

  const patches = buildPatch();
  const prisma = getPrisma();

  if (prisma) {
    for (const [slot, q] of Object.entries(patches) as Array<[MealSlot, VendorQuota]>) {
      await prisma.vendorQuota.upsert({
        where: { vendorId_mealSlot: { vendorId: targetVendorId, mealSlot: slot } },
        update: {
          isOpen: q.enabled,
          seatsTotal: q.totalTables,
          seatsRemaining: q.remainingTables,
          maxDiscount: q.maxDiscount,
        },
        create: {
          vendorId: targetVendorId,
          mealSlot: slot,
          isOpen: q.enabled,
          seatsTotal: q.totalTables,
          seatsRemaining: q.remainingTables,
          maxDiscount: q.maxDiscount,
        },
      });
    }

    const updated = await prisma.vendor.findUnique({
      where: { id: targetVendorId },
      include: { quotas: true },
    });
    if (!updated) throw new ApiError(404, "Vendor not found.");

    await writeAuditLog(actorId, "VENDOR_APPLY_PRESET", "VENDOR", targetVendorId, {
      preset: input.preset,
    });

    return mapPrismaVendor(updated);
  }

  const db = getMemoryDb();
  const vendor = db.vendors.find((v) => v.id === targetVendorId);
  if (!vendor) throw new ApiError(404, "Vendor not found.");

  for (const [slot, q] of Object.entries(patches) as Array<[MealSlot, VendorQuota]>) {
    vendor.quotas[slot] = { ...q };
  }

  await writeAuditLog(actorId, "VENDOR_APPLY_PRESET", "VENDOR", targetVendorId, {
    preset: input.preset,
  });

  return vendor;
}

// ============================================================================
// ADMIN
// ============================================================================

export async function getAdminOverview(): Promise<AdminOverviewResponse> {
  const dbMode = getDbMode();
  const redis = await getRedisHealth();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const prisma = getPrisma();
  if (prisma) {
    const [
      totalStudents,
      activeVendors,
      pendingVendors,
      bookingsToday,
      checkedInCount,
      noShowCount,
      flaggedUsersCount,
      allCheckedIn,
      recentDbBookings,
    ] = await Promise.all([
      prisma.user.count({ where: { role: PrismaUserRole.STUDENT } }),
      prisma.vendor.count({ where: { active: true, approved: true } }),
      prisma.vendor.count({ where: { approved: false } }),
      prisma.booking.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.booking.count({ where: { status: PrismaBookingStatus.CHECKED_IN } }),
      prisma.booking.count({ where: { status: PrismaBookingStatus.NO_SHOW } }),
      prisma.user.count({ where: { role: PrismaUserRole.STUDENT, trustScore: { lt: 80 } } }),
      prisma.booking.aggregate({
        where: { status: PrismaBookingStatus.CHECKED_IN },
        _sum: { estimatedSavedRm: true },
      }),
      prisma.booking.findMany({
        include: { vendor: true, user: true },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const resolved = checkedInCount + noShowCount;
    const platformShowUpRatePct =
      resolved === 0 ? 100 : Math.round((checkedInCount / resolved) * 100);

    return {
      dbMode,
      redis,
      kpis: {
        totalStudents,
        activeVendors,
        pendingVendors,
        bookingsToday,
        platformShowUpRatePct,
        flaggedUsersCount,
        totalSavedRm: Number((allCheckedIn._sum.estimatedSavedRm ?? 0).toFixed(2)),
      },
      recentBookings: recentDbBookings.map((b) =>
        formatBookingDTO(b, b.vendor, b.user)
      ),
    };
  }

  const db = getMemoryDb();
  const students = db.users.filter((u) => u.role === "STUDENT");
  const activeVendors = db.vendors.filter((v) => v.active && v.approved).length;
  const pendingVendors = db.vendors.filter((v) => !v.approved).length;
  const bookingsToday = db.bookings.filter(
    (b) => b.createdAt.getTime() >= startOfDay.getTime()
  ).length;
  const checkedIn = db.bookings.filter((b) => b.status === "CHECKED_IN");
  const noShowCount = db.bookings.filter((b) => b.status === "NO_SHOW").length;
  const resolved = checkedIn.length + noShowCount;
  const platformShowUpRatePct =
    resolved === 0 ? 100 : Math.round((checkedIn.length / resolved) * 100);
  const flaggedUsersCount = students.filter((u) => u.trustScore < 80).length;
  const totalSavedRm = Number(
    checkedIn.reduce((sum, b) => sum + b.estimatedSavedRm, 0).toFixed(2)
  );

  const vendorMap = new Map(db.vendors.map((v) => [v.id, v]));
  const userMap = new Map(db.users.map((u) => [u.id, u]));
  const recentBookings = [...db.bookings]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 15)
    .map((b) => {
      const v = vendorMap.get(b.vendorId);
      const u = userMap.get(b.userId);
      return formatBookingDTO(
        b,
        {
          name: v?.name ?? "Sunway Eatery",
          area: v?.area ?? "Bandar Sunway",
          signatureDish: v?.signatureDish ?? "Signature Dish",
          signaturePriceRm: v?.signaturePriceRm ?? 15,
          imageUrl: v?.imageUrl ?? DEFAULT_VENDOR_IMAGE_URL,
        },
        {
          name: u?.name ?? "Student",
          email: u?.email ?? "student@sunway.edu.my",
        }
      );
    });

  return {
    dbMode,
    redis,
    kpis: {
      totalStudents: students.length,
      activeVendors,
      pendingVendors,
      bookingsToday,
      platformShowUpRatePct,
      flaggedUsersCount,
      totalSavedRm,
    },
    recentBookings,
  };
}

export async function listAdminVendors(): Promise<VendorDTO[]> {
  const prisma = getPrisma();
  if (prisma) {
    const vendors = await prisma.vendor.findMany({
      include: { quotas: true },
      orderBy: [{ approved: "asc" }, { createdAt: "desc" }],
    });
    return vendors.map(mapPrismaVendor);
  }

  return [...getMemoryDb().vendors];
}

export async function createAdminVendor(
  actorId: string,
  input: NewVendorInput
): Promise<VendorDTO> {
  const id = slugifyVendorId(input.name);
  const signaturePriceRm = input.signaturePriceRm ?? input.avgPriceRm;
  const budgetTier = deriveBudgetTier(input.avgPriceRm);
  const distanceRing = deriveDistanceRing(input.distanceKm);
  const walkMinutes = Math.max(3, Math.round(input.distanceKm * 12));
  const quotas = makeQuotas({
    lunch: { enabled: true, totalTables: 5, remainingTables: 5, maxDiscount: 20 },
    tea: { enabled: true, totalTables: 8, remainingTables: 8, maxDiscount: 20 },
    dinner: { enabled: true, totalTables: 5, remainingTables: 5, maxDiscount: 20 },
  });
  const mapsUrl =
    input.mapsUrl?.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${input.name} ${input.area} Bandar Sunway`
    )}`;

  const prisma = getPrisma();
  if (prisma) {
    const created = await prisma.vendor.create({
      data: {
        id,
        name: input.name.trim(),
        area: input.area,
        address: input.address?.trim() || `${input.area}, Bandar Sunway`,
        campusLandmark:
          input.campusLandmark?.trim() || `${walkMinutes} min from Sunway University`,
        cuisine: input.cuisine?.trim() || "Malaysian",
        dietaryTags: input.dietaryTags,
        budgetTier,
        distanceKm: input.distanceKm,
        distanceRing,
        walkMinutes,
        signatureDish: input.signatureDish.trim(),
        signaturePriceRm,
        avgPriceRm: input.avgPriceRm,
        offerNote: input.offerNote?.trim() || "Valid on all dine-in mains and drinks",
        soloFriendly: true,
        maxPartySize: input.maxPartySize ?? 6,
        vibeNote: "Verified SpinEat Sunway partner.",
        mapsUrl,
        imageUrl: input.imageUrl?.trim() || DEFAULT_VENDOR_IMAGE_URL,
        active: input.active ?? true,
        approved: input.approved ?? true,
        quotas: {
          create: MEAL_SLOT_IDS.map((slot) => ({
            mealSlot: slot,
            isOpen: quotas[slot].enabled,
            seatsTotal: quotas[slot].totalTables,
            seatsRemaining: quotas[slot].remainingTables,
            maxDiscount: quotas[slot].maxDiscount,
          })),
        },
      },
      include: { quotas: true },
    });

    await writeAuditLog(actorId, "ADMIN_CREATE_VENDOR", "VENDOR", created.id, {
      name: created.name,
      area: created.area,
    });

    return mapPrismaVendor(created);
  }

  const db = getMemoryDb();
  const created: VendorDTO = {
    id,
    name: input.name.trim(),
    area: input.area,
    address: input.address?.trim() || `${input.area}, Bandar Sunway`,
    cuisine: input.cuisine?.trim() || "Malaysian",
    budgetTier,
    distanceKm: input.distanceKm,
    distanceRing,
    walkMinutes,
    dietaryTags: [...input.dietaryTags],
    avgPriceRm: input.avgPriceRm,
    signatureDish: input.signatureDish.trim(),
    signaturePriceRm,
    offerNote: input.offerNote?.trim() || "Valid on all dine-in mains and drinks",
    campusLandmark:
      input.campusLandmark?.trim() || `${walkMinutes} min from Sunway University`,
    soloFriendly: true,
    maxPartySize: input.maxPartySize ?? 6,
    vibeNote: "Verified SpinEat Sunway partner.",
    coords: { lat: 3.067, lng: 101.605 },
    mapsUrl,
    imageUrl: input.imageUrl?.trim() || DEFAULT_VENDOR_IMAGE_URL,
    active: input.active ?? true,
    approved: input.approved ?? true,
    quotas,
  };
  db.vendors.unshift(created);

  await writeAuditLog(actorId, "ADMIN_CREATE_VENDOR", "VENDOR", created.id, {
    name: created.name,
    area: created.area,
  });

  return created;
}

export async function updateAdminVendor(
  actorId: string,
  vendorId: string,
  patch: Partial<{
    name: string;
    area: SunwayArea;
    cuisine: string;
    signatureDish: string;
    avgPriceRm: number;
    offerNote: string;
    active: boolean;
    approved: boolean;
  }>
): Promise<VendorDTO> {
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!existing) throw new ApiError(404, "Vendor not found.");

    const updated = await prisma.vendor.update({
      where: { id: vendorId },
      data: {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.area !== undefined ? { area: patch.area } : {}),
        ...(patch.cuisine !== undefined ? { cuisine: patch.cuisine.trim() } : {}),
        ...(patch.signatureDish !== undefined
          ? { signatureDish: patch.signatureDish.trim() }
          : {}),
        ...(patch.avgPriceRm !== undefined
          ? {
              avgPriceRm: patch.avgPriceRm,
              budgetTier: deriveBudgetTier(patch.avgPriceRm),
            }
          : {}),
        ...(patch.offerNote !== undefined
          ? { offerNote: patch.offerNote.trim() }
          : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
        ...(patch.approved !== undefined ? { approved: patch.approved } : {}),
      },
      include: { quotas: true },
    });

    await writeAuditLog(actorId, "ADMIN_UPDATE_VENDOR", "VENDOR", vendorId, patch);
    return mapPrismaVendor(updated);
  }

  const db = getMemoryDb();
  const vendor = db.vendors.find((v) => v.id === vendorId);
  if (!vendor) throw new ApiError(404, "Vendor not found.");

  if (patch.name !== undefined) vendor.name = patch.name.trim();
  if (patch.area !== undefined) vendor.area = patch.area;
  if (patch.cuisine !== undefined) vendor.cuisine = patch.cuisine.trim();
  if (patch.signatureDish !== undefined) vendor.signatureDish = patch.signatureDish.trim();
  if (patch.avgPriceRm !== undefined) {
    vendor.avgPriceRm = patch.avgPriceRm;
    vendor.budgetTier = deriveBudgetTier(patch.avgPriceRm);
  }
  if (patch.offerNote !== undefined) vendor.offerNote = patch.offerNote.trim();
  if (patch.active !== undefined) vendor.active = patch.active;
  if (patch.approved !== undefined) vendor.approved = patch.approved;

  await writeAuditLog(actorId, "ADMIN_UPDATE_VENDOR", "VENDOR", vendorId, patch);
  return vendor;
}

export async function deleteAdminVendor(
  actorId: string,
  vendorId: string
): Promise<{ deletedId: string }> {
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!existing) throw new ApiError(404, "Vendor not found.");
    await prisma.vendor.delete({ where: { id: vendorId } });
    await writeAuditLog(actorId, "ADMIN_DELETE_VENDOR", "VENDOR", vendorId, {
      name: existing.name,
    });
    return { deletedId: vendorId };
  }

  const db = getMemoryDb();
  const idx = db.vendors.findIndex((v) => v.id === vendorId);
  if (idx === -1) throw new ApiError(404, "Vendor not found.");
  const [removed] = db.vendors.splice(idx, 1);

  await writeAuditLog(actorId, "ADMIN_DELETE_VENDOR", "VENDOR", vendorId, {
    name: removed.name,
  });

  return { deletedId: vendorId };
}

export async function listAdminUsers(): Promise<AdminUserRow[]> {
  const prisma = getPrisma();
  if (prisma) {
    const users = await prisma.user.findMany({
      include: {
        vendor: { select: { name: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as UserRole,
      campus: u.campus,
      verified: u.verified,
      trustScore: u.trustScore,
      cooldownUntil: u.cooldownUntil ? u.cooldownUntil.toISOString() : null,
      vendorId: u.vendorId,
      vendorName: u.vendor?.name ?? null,
      bookingsCount: u._count.bookings,
      createdAt: u.createdAt.toISOString(),
    }));
  }

  const db = getMemoryDb();
  const vendorMap = new Map(db.vendors.map((v) => [v.id, v.name]));
  return db.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    campus: u.campus,
    verified: u.verified,
    trustScore: u.trustScore,
    cooldownUntil: u.cooldownUntil ? u.cooldownUntil.toISOString() : null,
    vendorId: u.vendorId,
    vendorName: u.vendorId ? vendorMap.get(u.vendorId) ?? null : null,
    bookingsCount: db.bookings.filter((b) => b.userId === u.id).length,
    createdAt: u.createdAt.toISOString(),
  }));
}

export async function updateAdminUser(
  actorId: string,
  input: {
    userId: string;
    trustScore?: number;
    role?: UserRole;
    verified?: boolean;
    clearCooldown?: boolean;
    reason?: string;
  }
): Promise<AdminUserRow> {
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.user.findUnique({ where: { id: input.userId } });
    if (!existing) throw new ApiError(404, "User not found.");

    const nextTrust =
      typeof input.trustScore === "number"
        ? clampTrust(input.trustScore)
        : existing.trustScore;
    const delta = nextTrust - existing.trustScore;
    const nextCooldown = input.clearCooldown
      ? null
      : nextTrust < 80
        ? new Date(Date.now() + COOLDOWN_MS)
        : nextTrust >= 80
          ? null
          : existing.cooldownUntil;

    const updated = await prisma.user.update({
      where: { id: input.userId },
      data: {
        trustScore: nextTrust,
        cooldownUntil: nextCooldown,
        ...(input.role !== undefined ? { role: input.role as PrismaUserRole } : {}),
        ...(input.verified !== undefined ? { verified: input.verified } : {}),
      },
      include: {
        vendor: { select: { name: true } },
        _count: { select: { bookings: true } },
      },
    });

    if (delta !== 0) {
      await prisma.trustEvent.create({
        data: {
          userId: existing.id,
          delta,
          reason:
            input.reason?.trim() ||
            `Admin trust score adjustment (${existing.trustScore} -> ${nextTrust})`,
        },
      });
    }

    await writeAuditLog(actorId, "ADMIN_UPDATE_USER", "USER", existing.id, {
      previousTrust: existing.trustScore,
      newTrust: nextTrust,
      role: updated.role,
      reason: input.reason ?? "Admin governance action",
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role as UserRole,
      campus: updated.campus,
      verified: updated.verified,
      trustScore: updated.trustScore,
      cooldownUntil: updated.cooldownUntil
        ? updated.cooldownUntil.toISOString()
        : null,
      vendorId: updated.vendorId,
      vendorName: updated.vendor?.name ?? null,
      bookingsCount: updated._count.bookings,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  const db = getMemoryDb();
  const user = db.users.find((u) => u.id === input.userId);
  if (!user) throw new ApiError(404, "User not found.");

  const prevTrust = user.trustScore;
  if (typeof input.trustScore === "number") {
    user.trustScore = clampTrust(input.trustScore);
  }
  if (input.clearCooldown || user.trustScore >= 80) {
    user.cooldownUntil = null;
  } else if (user.trustScore < 80) {
    user.cooldownUntil = new Date(Date.now() + COOLDOWN_MS);
  }
  if (input.role !== undefined) user.role = input.role;
  if (input.verified !== undefined) user.verified = input.verified;

  const delta = user.trustScore - prevTrust;
  if (delta !== 0) {
    db.trustEvents.unshift({
      id: generateId("EVT"),
      userId: user.id,
      delta,
      reason:
        input.reason?.trim() ||
        `Admin trust score adjustment (${prevTrust} -> ${user.trustScore})`,
      bookingId: null,
      createdAt: new Date(),
    });
  }

  await writeAuditLog(actorId, "ADMIN_UPDATE_USER", "USER", user.id, {
    previousTrust: prevTrust,
    newTrust: user.trustScore,
    role: user.role,
    reason: input.reason ?? "Admin governance action",
  });

  const vendorName = user.vendorId
    ? db.vendors.find((v) => v.id === user.vendorId)?.name ?? null
    : null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    campus: user.campus,
    verified: user.verified,
    trustScore: user.trustScore,
    cooldownUntil: user.cooldownUntil ? user.cooldownUntil.toISOString() : null,
    vendorId: user.vendorId,
    vendorName,
    bookingsCount: db.bookings.filter((b) => b.userId === user.id).length,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function listAdminAuditLogs(limit = 50): Promise<AuditLogDTO[]> {
  const prisma = getPrisma();
  if (prisma) {
    const logs = await prisma.auditLog.findMany({
      include: { actor: true },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return logs.map((l) => ({
      id: l.id,
      actorId: l.actorId,
      actorName: l.actor.name,
      actorEmail: l.actor.email,
      actorRole: l.actor.role as UserRole,
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      meta: (l.meta ?? {}) as Record<string, unknown>,
      createdAt: l.createdAt.toISOString(),
    }));
  }

  const db = getMemoryDb();
  const userMap = new Map(db.users.map((u) => [u.id, u]));
  return db.auditLogs.slice(0, limit).map((l) => {
    const actor = userMap.get(l.actorId);
    return {
      id: l.id,
      actorId: l.actorId,
      actorName: actor?.name ?? "System",
      actorEmail: actor?.email ?? "system@makanwheel.my",
      actorRole: actor?.role ?? "ADMIN",
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      meta: l.meta,
      createdAt: l.createdAt.toISOString(),
    };
  });
}

// ============================================================================
// CRON: EXPIRE OVERDUE BOOKINGS (>15m past arriveBy)
// ============================================================================

export async function expireOverdueBookings(): Promise<{
  expiredCount: number;
  expiredIds: string[];
}> {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);
  const expiredIds: string[] = [];
  const prisma = getPrisma();

  if (prisma) {
    const overdue = await prisma.booking.findMany({
      where: {
        status: PrismaBookingStatus.ACTIVE,
        arriveBy: { lt: cutoff },
      },
      include: { user: true, vendor: true },
    });

    for (const b of overdue) {
      const nextTrust = clampTrust(b.user.trustScore - 10);
      const cooldownUntil =
        nextTrust < 80 ? new Date(Date.now() + COOLDOWN_MS) : b.user.cooldownUntil;

      await prisma.$transaction(async (tx) => {
        await tx.booking.update({
          where: { id: b.id },
          data: { status: PrismaBookingStatus.NO_SHOW },
        });
        await tx.user.update({
          where: { id: b.userId },
          data: { trustScore: nextTrust, cooldownUntil },
        });
        await tx.trustEvent.create({
          data: {
            userId: b.userId,
            delta: -10,
            reason: `Auto-expired no-show (>15 min past arrival) at ${b.vendor.name}`,
            bookingId: b.id,
          },
        });
      });

      expiredIds.push(b.id);
    }

    return { expiredCount: expiredIds.length, expiredIds };
  }

  const db = getMemoryDb();
  const overdue = db.bookings.filter(
    (b) => b.status === "ACTIVE" && b.arriveBy.getTime() < cutoff.getTime()
  );

  for (const b of overdue) {
    const student = db.users.find((u) => u.id === b.userId);
    const vendor = db.vendors.find((v) => v.id === b.vendorId);
    b.status = "NO_SHOW";

    if (student) {
      student.trustScore = clampTrust(student.trustScore - 10);
      if (student.trustScore < 80) {
        student.cooldownUntil = new Date(Date.now() + COOLDOWN_MS);
      }
      db.trustEvents.unshift({
        id: generateId("EVT"),
        userId: student.id,
        delta: -10,
        reason: `Auto-expired no-show (>15 min past arrival) at ${vendor?.name ?? "eatery"}`,
        bookingId: b.id,
        createdAt: new Date(),
      });
    }

    expiredIds.push(b.id);
  }

  return { expiredCount: expiredIds.length, expiredIds };
}
