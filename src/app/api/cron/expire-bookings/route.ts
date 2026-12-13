import { NextRequest, NextResponse } from "next/server";
import { expireOverdueBookings } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  if (!secret) {
    // Allow local dev testing when CRON_SECRET is unset ONLY in non-production
    return process.env.NODE_ENV !== "production";
  }
  return authHeader === `Bearer ${secret}`;
}

async function handleCron(request: NextRequest) {
  try {
    if (!isAuthorizedCron(request)) {
      return NextResponse.json(
        { error: "Unauthorized cron invocation" },
        { status: 401 }
      );
    }

    const result = await expireOverdueBookings();
    return NextResponse.json(
      {
        ok: true,
        ranAt: new Date().toISOString(),
        ...result,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
