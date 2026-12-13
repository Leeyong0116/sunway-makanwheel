import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getStudentBootstrap } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";
import type {
  BudgetTier,
  DietaryTag,
  DistanceRing,
  MealSlot,
  SpinFilters,
  SquadMode,
} from "@/lib/types";

const VALID_SLOTS: MealSlot[] = ["breakfast", "lunch", "tea", "dinner", "supper"];
const VALID_DIETARY: DietaryTag[] = ["halal", "pork-free", "vegetarian"];

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = request.nextUrl;
    const slotParam = searchParams.get("slot") as MealSlot | null;
    const slotOverride =
      slotParam && VALID_SLOTS.includes(slotParam) ? slotParam : undefined;

    const filters: Partial<SpinFilters> = {};

    const dietaryRaw = searchParams.get("dietary");
    if (dietaryRaw) {
      filters.dietary = dietaryRaw
        .split(",")
        .map((s) => s.trim())
        .filter((s): s is DietaryTag =>
          VALID_DIETARY.includes(s as DietaryTag)
        );
    }

    const budget = searchParams.get("budget") as BudgetTier | null;
    if (budget === "under-15" || budget === "15-30" || budget === "any") {
      filters.budget = budget;
    }

    const maxDist = Number(searchParams.get("maxDistanceKm"));
    if (maxDist === 1.5 || maxDist === 5 || maxDist === 15) {
      filters.maxDistanceKm = maxDist as DistanceRing;
    }

    const mode = searchParams.get("mode") as SquadMode | null;
    if (mode === "solo" || mode === "squad") {
      filters.mode = mode;
    }

    const partySize = Number(searchParams.get("partySize"));
    if (Number.isFinite(partySize) && partySize >= 1 && partySize <= 10) {
      filters.partySize = Math.round(partySize);
    }

    const data = await getStudentBootstrap(session.sub, filters, slotOverride);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
