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
  distanceKm: number;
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
  quotas: Record<MealSlot, VendorQuota>;
}

export interface NewVendorInput {
  name: string;
  area: SunwayArea;
  address?: string;
  distanceKm: number;
  dietaryTags: DietaryTag[];
  avgPriceRm: number;
  signatureDish: string;
  signaturePriceRm?: number;
  offerNote?: string;
  campusLandmark?: string;
  maxPartySize?: number;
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

export type BookingStatus = "active" | "checked-in" | "cancelled" | "no-show";

export interface Booking {
  id: string;
  vendorId: string;
  vendorName: string;
  vendorArea: SunwayArea;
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
}

export interface TrustEvent {
  id: string;
  delta: number;
  reason: string;
  vendorName?: string;
  timestamp: number;
  resultingScore: number;
}

export interface StudentProfile {
  name: string;
  email: string;
  campus: string;
  university: string;
  verified: boolean;
  trustScore: number;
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
