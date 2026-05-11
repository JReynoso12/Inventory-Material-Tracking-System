import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { updateUserRole } from "@/app/actions/inventory";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Button, Card } from "@/components/ui";
import { roleLabels } from "@/lib/roles";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .maybeSingle();

  const role = (profile?.role ?? "engineer") as UserRole;

  if (!isAdmin(role)) {
    return (
      <Card className="p-5">
        <p className="text-sm text-zinc-300">Team administration is limited to admins.</p>
      </Card>
    );
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Team & roles</h2>
          <p className="text-sm text-zinc-400">
            Roles live in Supabase <code className="text-cyan-400">profiles.role</code>—never trust client-only
            checks for sensitive actions.
          </p>
        </div>
        <Link
          href="/admin/purchase-order"
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          Purchase order slip
        </Link>
      </div>
      <ErrorBanner message={params.error} />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-950/80 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {(profiles ?? []).map((p) => (
                <tr key={p.id} className="hover:bg-zinc-900/40">
                  <td className="px-5 py-3">
                    <p className="font-medium text-zinc-100">{p.full_name || p.email}</p>
                    <p className="text-xs text-zinc-500">{p.email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <Badge tone="neutral">{roleLabels[p.role as UserRole]}</Badge>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {p.id === user!.id ? (
                      <span className="text-xs text-zinc-500">You</span>
                    ) : (
                      <form action={updateUserRole} className="inline-flex items-center gap-2">
                        <input type="hidden" name="user_id" value={p.id} />
                        <span className="sr-only">Role</span>
                        <select
                          id={`role-${p.id}`}
                          name="role"
                          defaultValue={p.role}
                          className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                        >
                          <option value="engineer">Engineer</option>
                          <option value="warehouse_staff">Warehouse</option>
                          <option value="admin">Admin</option>
                        </select>
                        <Button type="submit" variant="secondary" className="px-3 py-1 text-xs">
                          Save
                        </Button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
