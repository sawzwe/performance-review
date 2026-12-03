import { redirect } from "next/navigation";
import { homeFor, requireUser } from "@/shared/auth/session";

/** Everyone lands on the home that fits their role. */
export default async function Home() {
  redirect(homeFor(await requireUser()));
}
