import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { listAdminUsers, updateAdminUser } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const patchUserSchema = z.object({
  userId: z.string().trim().min(1),
  trustScore: z.number().int().min(0).max(100).optional(),
  role: z.enum(["STUDENT", "VENDOR", "ADMIN"]).optional(),
  verified: z.boolean().optional(),
  clearCooldown: z.boolean().optional(),
  reason: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const { errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const users = await listAdminUsers();
    return NextResponse.json({ users }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = patchUserSchema.parse(body);

    const user = await updateAdminUser(session.sub, parsed);
    return NextResponse.json({ user }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
