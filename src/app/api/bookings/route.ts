import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createBooking } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const createBookingSchema = z.object({
  mealSlot: z.enum(["breakfast", "lunch", "tea", "dinner", "supper"]).optional(),
  vendorId: z.string().trim().min(1).optional(),
  partySize: z.number().int().min(1).max(6).default(1),
  etaMinutes: z.union([z.literal(15), z.literal(30), z.literal(45)]).default(30),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createBookingSchema.parse(body);

    const result = await createBooking(session.sub, parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
