import { redirect } from "next/navigation";
import { Welcome } from "@/components/auth/welcome";
import { destinationFor } from "@/lib/auth/destination";
import { getCurrentUser } from "@/lib/auth/session";

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (user) {
    const to = await destinationFor(user.id);
    if (to !== "/") redirect(to);
  }
  return <Welcome />;
}
