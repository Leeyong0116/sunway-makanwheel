import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getAdminOverview } from "@/lib/data-layer";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const { errorResponse } = await requireApiAuth(["ADMIN"]);
    if (errorResponse) return errorResponse;

    const data = await getAdminOverview();
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
