import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { rejectSpin } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const rejectSchema = z.object({
  mealSlot: z.enum(["breakfast", "lunch", "tea", "dinner", "supper"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json().catch(() => ({}));
    const parsed = rejectSchema.parse(body);

    const updatedSession = await rejectSpin(session.sub, parsed);
    return NextResponse.json({ session: updatedSession }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
