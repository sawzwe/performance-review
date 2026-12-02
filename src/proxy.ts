import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/shared/supabase/proxy";

const PUBLIC_PATHS = ["/login", "/welcome"];

/**
 * First line of defence only: refresh the session and send signed-out users to /welcome.
 * Role checks happen in layouts (requireRole) and, finally, in the database (RLS).
 */
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!userId && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/welcome";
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
