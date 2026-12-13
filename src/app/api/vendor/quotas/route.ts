import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { vendorUpdateQuota } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const quotaSchema = z.object({
  vendorId: z.string().trim().optional(),
  mealSlot: z.enum(["breakfast", "lunch", "tea", "dinner", "supper"]),
  enabled: z.boolean().optional(),
  totalTables: z.number().int().min(0).max(50).optional(),
  remainingTables: z.number().int().min(0).max(50).optional(),
  maxDiscount: z.union([z.literal(20), z.literal(10), z.literal(5)]).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["VENDOR", "ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = quotaSchema.parse(body);

    const vendor = await vendorUpdateQuota(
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
