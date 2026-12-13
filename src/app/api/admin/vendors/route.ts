import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createAdminVendor, listAdminVendors } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(100),
  area: z.enum([
    "Sunway Geo",
    "Bandar Sunway",
    "PJS 11",
    "Sunway Pyramid",
    "SS15",
    "Subang Jaya",
    "USJ",
  ]),
  address: z.string().trim().max(200).optional(),
  cuisine: z.string().trim().max(80).optional(),
  distanceKm: z.number().min(0.1).max(30),
  dietaryTags: z.array(z.enum(["halal", "pork-free", "vegetarian"])).default([]),
  avgPriceRm: z.number().min(3).max(200),
  signatureDish: z.string().trim().min(2).max(120),
  signaturePriceRm: z.number().min(3).max(200).optional(),
  offerNote: z.string().trim().max(200).optional(),
  campusLandmark: z.string().trim().max(150).optional(),
  maxPartySize: z.number().int().min(1).max(12).optional(),
  mapsUrl: z.string().trim().url().optional(),
  active: z.boolean().optional(),
  approved: z.boolean().optional(),
});

export async function GET() {
  try {
    const { errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const vendors = await listAdminVendors();
    return NextResponse.json({ vendors }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createVendorSchema.parse(body);

    const vendor = await createAdminVendor(session.sub, parsed);
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
