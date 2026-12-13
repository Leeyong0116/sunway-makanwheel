import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { findUserById } from "@/lib/data-layer";
import { getDbMode } from "@/lib/db";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null, dbMode: getDbMode() },
      { status: 200 }
    );
  }

  const user = await findUserById(session.sub);
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null, dbMode: getDbMode() },
      { status: 200 }
    );
  }

  return NextResponse.json(
    { authenticated: true, user, dbMode: getDbMode() },
    { status: 200 }
  );
}
