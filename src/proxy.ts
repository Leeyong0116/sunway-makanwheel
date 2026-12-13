import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "makanwheel_session";
const DEV_FALLBACK_SECRET =
  "makanwheel-sunway-dev-jwt-secret-change-in-production-2026";

type Role = "STUDENT" | "VENDOR" | "ADMIN";

async function readRoleFromRequest(
  request: NextRequest
): Promise<{ authenticated: boolean; role: Role | null }> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { authenticated: false, role: null };
  }

  try {
    const raw = process.env.JWT_SECRET?.trim() || DEV_FALLBACK_SECRET;
    const secret = new TextEncoder().encode(raw);
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    const role = payload.role;
    if (role === "STUDENT" || role === "VENDOR" || role === "ADMIN") {
      return { authenticated: true, role };
    }
    return { authenticated: false, role: null };
  } catch {
    return { authenticated: false, role: null };
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { authenticated, role } = await readRoleFromRequest(request);

  // 1. Strict API RBAC: /api/admin/:path*
  if (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) {
    if (!authenticated) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    if (role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: ADMIN role required" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // 2. Strict API RBAC: /api/vendor/:path*
  if (pathname === "/api/vendor" || pathname.startsWith("/api/vendor/")) {
    if (!authenticated) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    if (role !== "VENDOR" && role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: VENDOR or ADMIN role required" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // 3. Page RBAC: /admin and /admin/:path*
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!authenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  // 4. Page RBAC: /vendor and /vendor/:path*
  if (pathname === "/vendor" || pathname.startsWith("/vendor/")) {
    if (!authenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "VENDOR" && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/vendor",
    "/vendor/:path*",
    "/api/admin/:path*",
    "/api/vendor/:path*",
  ],
};
