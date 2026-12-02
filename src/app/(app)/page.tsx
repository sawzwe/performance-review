import { redirect } from "next/navigation";
import { homeFor, requireUser } from "@/shared/auth/session";

export default async function Home() {
  redirect(homeFor(await requireUser()));
}
