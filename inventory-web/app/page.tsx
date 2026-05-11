import { redirect } from "next/navigation";

/** Fallback when middleware env is not configured; normal traffic is redirected in middleware. */
export default function Home() {
  redirect("/login");
}
