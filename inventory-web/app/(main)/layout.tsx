import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/AppSidebar";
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
    <div className="flex min-h-screen">
      <AppSidebar role={role} displayName={displayName} />
      <div className="flex min-h-screen flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/80 px-6 py-4 backdrop-blur md:px-8">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Engineering operations
          </p>
          <h1 className="text-lg font-semibold text-white">Material control tower</h1>
        </header>
        <main className="flex-1 px-6 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
