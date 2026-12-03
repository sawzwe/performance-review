import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/shared/supabase/proxy";

/** Only for signed-out users (signed-in users are sent home). */
const PUBLIC_PATHS = ["/login"];
/** Open to everyone, signed in or not (the component gallery has no data). */
const OPEN_PATHS = ["/design"];

const matches = (paths: string[], pathname: string) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * First line of defence only: refresh the session and send signed-out users to /login.
 * Role checks happen in layouts (requireRole) and, finally, in the database (RLS).
 */
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname } = request.nextUrl;
  if (matches(OPEN_PATHS, pathname)) return response;
  const isPublic = matches(PUBLIC_PATHS, pathname);

  if (!userId && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (userId && isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
