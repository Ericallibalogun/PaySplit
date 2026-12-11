import { redirect } from "next/navigation";

// Figma has one Profile & Setting page; old sub-routes jump to its section.
export default function Page() {
  redirect("/settings#notifications");
}
