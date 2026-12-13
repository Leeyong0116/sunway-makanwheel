import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { deleteAdminVendor, updateAdminVendor } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const patchVendorSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  area: z
    .enum([
      "Sunway Geo",
      "Bandar Sunway",
      "PJS 11",
      "Sunway Pyramid",
      "SS15",
      "Subang Jaya",
      "USJ",
    ])
    .optional(),
  cuisine: z.string().trim().max(80).optional(),
  signatureDish: z.string().trim().min(2).max(120).optional(),
  avgPriceRm: z.number().min(3).max(200).optional(),
  offerNote: z.string().trim().max(200).optional(),
  active: z.boolean().optional(),
  approved: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchVendorSchema.parse(body);

    const vendor = await updateAdminVendor(session.sub, id, parsed);
    return NextResponse.json({ vendor }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const result = await deleteAdminVendor(session.sub, id);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
