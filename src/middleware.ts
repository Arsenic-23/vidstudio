import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";


const protectedPaths = ["/dashboard", "/project", "/videos"];


const authPaths = ["/auth/login", "/auth/register", "/auth/reset", "/login", "/register"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get("session-token")?.value;

  
  const isProtected = protectedPaths.some((path) => pathname.startsWith(path));
  if (isProtected && !sessionToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  
  const isAuthPage = authPaths.some((path) => pathname === path);
  if (isAuthPage && sessionToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/project/:path*", "/auth/:path*", "/videos/:path*", "/login", "/register"],
};
