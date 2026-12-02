import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/shared/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/welcome", request.url), { status: 303 });
}
