import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { vendorUpdateOffer } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const offerSchema = z.object({
  vendorId: z.string().trim().optional(),
  signatureDish: z.string().trim().min(2).max(120).optional(),
  avgPriceRm: z.number().min(3).max(200).optional(),
  signaturePriceRm: z.number().min(3).max(200).optional(),
  offerNote: z.string().trim().min(2).max(200).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = offerSchema.parse(body);

    const vendor = await vendorUpdateOffer(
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
