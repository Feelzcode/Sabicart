import { redirect } from "next/navigation";

export default function Policies() {
  redirect("/dashboard/settings?t=policies");
}
