import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const authPage = pathname === "/login" || pathname === "/signup";
  if (dashboard || authPage) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (dashboard && !token) {
      const login = new URL("/login", request.url);
      login.searchParams.set("callbackUrl", pathname + search);
      return NextResponse.redirect(login);
    }
    if (authPage && token) return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const scripts = "script-src 'self' 'nonce-" + nonce + "'" +
    (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "");
  const policy = [
    "default-src 'self'",
    scripts + " https://apis.google.com https://checkout.razorpay.com https://cdn.jsdelivr.net",
    "frame-ancestors 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net",
    "img-src 'self' data: blob: https://images.unsplash.com https://www.google.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://api.iconify.design https://cdn.jsdelivr.net",
    "connect-src 'self' https://generativelanguage.googleapis.com https://api.unsplash.com https://api.razorpay.com https://lumberjack.razorpay.com https://cdn.jsdelivr.net https://api.iconify.design",
    "frame-src 'self' https://www.figma.com https://www.youtube.com https://codepen.io https://codesandbox.io https://docs.google.com https://www.google.com https://www.loom.com https://airtable.com https://typeform.com https://excalidraw.com https://player.vimeo.com https://api.razorpay.com https://checkout.razorpay.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Content-Security-Policy-Report-Only", scripts + " 'strict-dynamic'");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|.*[.]svg$).*)"],
};
