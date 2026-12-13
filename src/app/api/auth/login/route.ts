import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { ApiError, findUserWithHashByEmail } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const record = await findUserWithHashByEmail(parsed.email);
    if (!record) {
      throw new ApiError(401, "Invalid email or password.");
    }

    const ok = await verifyPassword(parsed.password, record.passwordHash);
    if (!ok) {
      throw new ApiError(401, "Invalid email or password.");
    }

    const token = await signSessionToken({
      sub: record.user.id,
      email: record.user.email,
      name: record.user.name,
      role: record.user.role,
      vendorId: record.user.vendorId,
    });

    const response = NextResponse.json({ user: record.user }, { status: 200 });
    return attachSessionCookie(response, token);
  } catch (err) {
    return handleApiError(err);
  }
}
