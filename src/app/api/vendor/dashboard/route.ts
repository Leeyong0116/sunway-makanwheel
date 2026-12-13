import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getVendorDashboard } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";
import type { MealSlot } from "@/lib/types";

const VALID_SLOTS: MealSlot[] = ["breakfast", "lunch", "tea", "dinner", "supper"];

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = request.nextUrl;
    const vendorId = searchParams.get("vendorId") ?? undefined;
    const slotParam = searchParams.get("slot") as MealSlot | null;
    const slot = slotParam && VALID_SLOTS.includes(slotParam) ? slotParam : undefined;

    const data = await getVendorDashboard(
      session.sub,
      session.role,
      session.vendorId,
      vendorId,
      slot
    );
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
