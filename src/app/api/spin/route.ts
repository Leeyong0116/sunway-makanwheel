import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { spinWheel } from "@/lib/data-layer";
import { checkSpinRateLimit } from "@/lib/redis";
import { handleApiError } from "@/lib/api-utils";

const spinSchema = z.object({
  mealSlot: z.enum(["breakfast", "lunch", "tea", "dinner", "supper"]).optional(),
  filters: z
    .object({
      dietary: z.array(z.enum(["halal", "pork-free", "vegetarian"])).optional(),
      budget: z.enum(["under-15", "15-30", "any"]).optional(),
      maxDistanceKm: z.union([z.literal(1.5), z.literal(5), z.literal(15)]).optional(),
      mode: z.enum(["solo", "squad"]).optional(),
      partySize: z.number().int().min(1).max(10).optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const rl = await checkSpinRateLimit(session.sub);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Too many spin requests. Try again in ${rl.resetInSeconds}s.`,
          resetInSeconds: rl.resetInSeconds,
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = spinSchema.parse(body);

    const result = await spinWheel(session.sub, parsed);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
