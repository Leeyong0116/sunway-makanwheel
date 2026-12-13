import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { listAdminAuditLogs } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const limitParam = Number(request.nextUrl.searchParams.get("limit"));
    const limit =
      Number.isFinite(limitParam) && limitParam >= 1 && limitParam <= 200
        ? Math.round(limitParam)
        : 50;

    const logs = await listAdminAuditLogs(limit);
    return NextResponse.json({ logs }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
