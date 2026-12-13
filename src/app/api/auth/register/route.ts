import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { registerUser } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100),
  role: z.enum(["STUDENT", "VENDOR"]).default("STUDENT"),
  campus: z.string().trim().max(80).optional(),
  vendorId: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const passwordHash = await hashPassword(parsed.password);
    const user = await registerUser({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role: parsed.role,
      campus: parsed.campus,
      vendorId: parsed.vendorId,
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      vendorId: user.vendorId,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    return attachSessionCookie(response, token);
  } catch (err) {
    return handleApiError(err);
  }
}
