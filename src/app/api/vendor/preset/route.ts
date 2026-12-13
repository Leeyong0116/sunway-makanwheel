import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { vendorApplyPreset } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const presetSchema = z.object({
  vendorId: z.string().trim().optional(),
  preset: z.enum(["boost-offpeak", "cap-lunch", "pause-all"]),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = presetSchema.parse(body);

    const vendor = await vendorApplyPreset(
      session.sub,
      session.role,
      session.vendorId,
      parsed
    );
    return NextResponse.json({ vendor }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
