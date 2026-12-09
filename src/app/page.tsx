import { redirect } from "next/navigation";

// Entry: send visitors to sign in (signed-in users are redirected to /dashboard by the proxy later)
export default function Home() {
  redirect("/sign-in");
}
