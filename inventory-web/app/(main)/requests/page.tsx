import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { canReviewRequests } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { Badge, Button, Card } from "@/components/ui";

const statusTone = {
  pending: "warning" as const,
  approved: "info" as const,
  rejected: "danger" as const,
  fulfilled: "success" as const,
  cancelled: "neutral" as const,
};

export default async function RequestsPage() {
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
  const reviewer = canReviewRequests(role);

  const { data: requests } = await supabase
    .from("material_requests")
    .select("id, title, status, created_at, project_id")
    .order("created_at", { ascending: false })
    .limit(100);

  const projectIds = [...new Set((requests ?? []).map((r) => r.project_id).filter(Boolean))] as string[];
  const { data: projects } = projectIds.length
    ? await supabase.from("projects").select("id, name, code").in("id", projectIds)
    : { data: [] as { id: string; name: string; code: string | null }[] };

  const projMap = Object.fromEntries((projects ?? []).map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Material requests</h2>
          <p className="text-sm text-zinc-400">
            Engineers raise needs with line-level detail. Warehouse approves, rejects, or fulfills against
            inventory.
          </p>
        </div>
        <Link href="/requests/new">
          <Button type="button" className="w-full md:w-auto">
            New request
          </Button>
        </Link>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-950/80 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3">Opened</th>
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right"> </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {(requests ?? []).map((r) => {
                const p = r.project_id ? projMap[r.project_id] : undefined;
                return (
                  <tr key={r.id} className="hover:bg-zinc-900/40">
                    <td className="px-5 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-medium text-zinc-100">{r.title}</td>
                    <td className="px-5 py-3 text-zinc-400">
                      {p ? (
                        <>
                          {p.code && <span className="mr-1 font-mono text-xs">{p.code}</span>}
                          {p.name}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/requests/${r.id}`}
                        className="text-xs font-medium text-cyan-400 hover:underline"
                      >
                        {reviewer || r.status === "pending" ? "Open" : "View"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!requests?.length && (
            <p className="px-5 py-12 text-center text-sm text-zinc-500">No requests yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
