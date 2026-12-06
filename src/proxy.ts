// Gives every visitor an anonymous session id cookie on their first request.
// The cookie is also written onto the forwarded request, so server components
// rendering this very request can already read it.
import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  isValidSessionId,
  newSessionId,
  sessionCookieOptions,
} from "@/lib/session-id";

export function proxy(request: NextRequest) {
  if (isValidSessionId(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  const sessionId = newSessionId();
  request.cookies.set(SESSION_COOKIE, sessionId);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions);
  return response;
}

export const config = {
  // Skip static assets and Next internals.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|pdf|ico)$).*)"],
};
