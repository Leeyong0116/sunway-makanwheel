import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./data-layer";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.statusCode });
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return NextResponse.json(
      {
        error: first
          ? `${first.path.join(".") || "input"}: ${first.message}`
          : "Invalid request payload",
        issues: err.issues,
      },
      { status: 400 }
    );
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: 500 }
  );
}
