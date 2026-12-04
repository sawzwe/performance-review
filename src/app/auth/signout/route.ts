import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/shared/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}

/** Only used when a signed-in user has no profile: sign out and explain on the login page. */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("reason") !== "no_profile") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login?error=no_profile", request.url));
}
