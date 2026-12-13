export type UserRole = "STUDENT" | "VENDOR" | "ADMIN";

export type MealSlot = "breakfast" | "lunch" | "tea" | "dinner" | "supper";

export interface MealSlotMeta {
  id: MealSlot;
  label: string;
  shortLabel: string;
  timeRange: string;
  startHour: number;
  endHour: number;
}

export type DietaryTag = "halal" | "pork-free" | "vegetarian";

export type BudgetTier = "under-15" | "15-30" | "any";

export type DistanceRing = 1.5 | 5 | 15;

export type SquadMode = "solo" | "squad";

export type TrustTier = "trusted" | "warning" | "cooldown";

export type DiscountPercent = 20 | 10 | 5;

export type EtaMinutes = 15 | 30 | 45;

export type VendorPreset = "boost-offpeak" | "cap-lunch" | "pause-all";

export type DbMode = "postgres" | "memory-preview";

export interface VendorQuota {
  enabled: boolean;
  totalTables: number;
  remainingTables: number;
  maxDiscount: DiscountPercent;
}

export type SunwayArea =
  | "Sunway Geo"
  | "Bandar Sunway"
  | "PJS 11"
  | "Sunway Pyramid"
  | "SS15"
  | "Subang Jaya"
  | "USJ";

export interface Vendor {
  id: string;
  name: string;
  area: SunwayArea;
  address: string;
  cuisine?: string;
  budgetTier?: BudgetTier;
  distanceKm: number;
  distanceRing?: DistanceRing;
  walkMinutes: number;
  dietaryTags: DietaryTag[];
  avgPriceRm: number;
  signatureDish: string;
  signaturePriceRm: number;
  offerNote: string;
  campusLandmark: string;
  soloFriendly: boolean;
  maxPartySize: number;
  vibeNote: string;
  coords: {
    lat: number;
    lng: number;
  };
  mapsUrl: string;
  imageUrl?: string;
  active?: boolean;
  approved?: boolean;
  quotas: Record<MealSlot, VendorQuota>;
}

export interface VendorDTO extends Vendor {
  cuisine: string;
  budgetTier: BudgetTier;
  distanceRing: DistanceRing;
  imageUrl: string;
  active: boolean;
  approved: boolean;
}

export interface NewVendorInput {
  name: string;
  area: SunwayArea;
  address?: string;
  cuisine?: string;
  distanceKm: number;
  dietaryTags: DietaryTag[];
  avgPriceRm: number;
  signatureDish: string;
  signaturePriceRm?: number;
  offerNote?: string;
  campusLandmark?: string;
  maxPartySize?: number;
  mapsUrl?: string;
  imageUrl?: string;
  active?: boolean;
  approved?: boolean;
}

export interface VendorOfferPatch {
  signatureDish?: string;
  avgPriceRm?: number;
  signaturePriceRm?: number;
  offerNote?: string;
}

export interface SpinFilters {
  dietary: DietaryTag[];
  budget: BudgetTier;
  maxDistanceKm: DistanceRing;
  mode: SquadMode;
  partySize: number;
}

export interface SpinSession {
  mealSlot: MealSlot;
  attemptsUsed: number;
  rejectedVendorIds: string[];
  currentResultVendorId: string | null;
  resultExpiresAt: number | null;
  lockedOut: boolean;
  activeBookingId: string | null;
}

export interface SpinSessionDTO extends SpinSession {
  id: string;
  dateKey: string;
  pendingDiscount: DiscountPercent | null;
  pendingVendor: VendorDTO | null;
}

export type BookingStatus = "active" | "checked-in" | "cancelled" | "no-show";

export type ApiBookingStatus = "ACTIVE" | "CHECKED_IN" | "CANCELLED" | "NO_SHOW";

export interface Booking {
  id: string;
  vendorId: string;
  vendorName: string;
  vendorArea: SunwayArea;
  vendorImageUrl?: string;
  signatureDish: string;
  signaturePriceRm: number;
  mealSlot: MealSlot;
  discountPercent: DiscountPercent;
  partySize: number;
  mode: SquadMode;
  studentName: string;
  studentEmail: string;
  checkInCode: string;
  qrPayload: string;
  status: BookingStatus;
  etaMinutes: EtaMinutes;
  latePingSent?: boolean;
  latePingAt?: number;
  noShowUndone?: boolean;
  createdAt: number;
  graceCancelUntil: number;
  arriveBy: number;
  resolvedAt?: number;
  estimatedSavedRm?: number;
}

export interface TrustEvent {
  id: string;
  delta: number;
  reason: string;
  vendorName?: string;
  bookingId?: string | null;
  timestamp: number;
  resultingScore: number;
}

export interface StudentProfile {
  id?: string;
  name: string;
  email: string;
  campus: string;
  university: string;
  verified: boolean;
  trustScore: number;
  cooldownUntil?: number | null;
  trustHistory: TrustEvent[];
}

export interface StudentStats {
  totalSavedRm: number;
  uniqueSpotsVisited: number;
  onTimeStreak: number;
  totalCheckIns: number;
}

export interface VendorMetrics {
  upcomingTables: number;
  checkedInCount: number;
  showUpRatePct: number;
  estimatedRevenueRm: number;
  seatsLeftForActiveSlot: number;
}

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  campus: string;
  verified: boolean;
  trustScore: number;
  cooldownUntil: string | null;
  vendorId: string | null;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface RedisHealth {
  mode: "upstash" | "memory-fallback";
  connected: boolean;
  latencyMs: number | null;
}

export interface StudentBootstrapResponse {
  user: AuthUserDTO;
  currentMealSlot: MealSlot;
  dateKey: string;
  session: SpinSessionDTO;
  activeBooking: Booking | null;
  bookings: Booking[];
  trustEvents: TrustEvent[];
  stats: StudentStats;
  eligibleVendors: VendorDTO[];
  allVendors: VendorDTO[];
  nextDiscount: DiscountPercent | null;
}

export interface SpinResponse {
  session: SpinSessionDTO;
  vendor: VendorDTO;
  discountPercent: DiscountPercent;
  pendingExpiresAt: number;
  remainingAttempts: number;
}

export interface VendorDashboardResponse {
  user: AuthUserDTO;
  vendor: VendorDTO;
  vendors: VendorDTO[];
  activeSlot: MealSlot;
  metrics: VendorMetrics;
  bookings: Booking[];
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  campus: string;
  verified: boolean;
  trustScore: number;
  cooldownUntil: string | null;
  vendorId: string | null;
  vendorName: string | null;
  bookingsCount: number;
  createdAt: string;
}

export interface AdminOverviewResponse {
  dbMode: DbMode;
  redis: RedisHealth;
  kpis: {
    totalStudents: number;
    activeVendors: number;
    pendingVendors: number;
    bookingsToday: number;
    platformShowUpRatePct: number;
    flaggedUsersCount: number;
    totalSavedRm: number;
  };
  recentBookings: Booking[];
}
