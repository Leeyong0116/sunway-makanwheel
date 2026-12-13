import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { vendorCheckIn } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const checkinSchema = z.object({
  codeOrToken: z.string().trim().min(1, "4-digit code or QR payload is required"),
  vendorId: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = checkinSchema.parse(body);

    const result = await vendorCheckIn(
      session.sub,
      session.role,
      session.vendorId,
      parsed
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
