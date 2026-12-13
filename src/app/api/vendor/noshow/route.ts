import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { vendorMarkNoShow } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const noShowSchema = z.object({
  bookingId: z.string().trim().min(1, "bookingId is required"),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = noShowSchema.parse(body);

    const result = await vendorMarkNoShow(
      session.sub,
      session.role,
      session.vendorId,
      parsed.bookingId
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
