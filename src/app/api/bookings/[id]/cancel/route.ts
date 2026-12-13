import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { cancelBooking } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const result = await cancelBooking(session.sub, id);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
