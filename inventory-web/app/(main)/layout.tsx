import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MainAppShell } from "@/components/MainAppShell";
import type { UserRole } from "@/types/database";

/** Always read fresh session + profile for the sidebar (role, name). */
export const dynamic = "force-dynamic";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[layout] profiles select:", profileError.message);
  }

  const role = (profile?.role ?? "engineer") as UserRole;
  const displayName = profile?.full_name || profile?.email || user.email || "User";

  return (
    <MainAppShell role={role} displayName={displayName}>
      {children}
    </MainAppShell>
  );
}
