import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canReviewRequests } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { updateRequestStatus } from "@/app/actions/inventory";
import { Badge, Button, Card, Input, Label, Textarea } from "@/components/ui";
import { ErrorBanner } from "@/components/ErrorBanner";

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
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

  const { data: req } = await supabase.from("material_requests").select("*").eq("id", id).maybeSingle();
  if (!req) notFound();

  const [{ data: items }, { data: requester }, { data: project }] = await Promise.all([
    supabase.from("material_request_items").select("*").eq("request_id", id),
    supabase.from("profiles").select("full_name, email").eq("id", req.requested_by).maybeSingle(),
    req.project_id
      ? supabase.from("projects").select("name, code").eq("id", req.project_id).maybeSingle()
      : Promise.resolve({ data: null as { name: string; code: string | null } | null }),
  ]);

  const materialIds = [...new Set((items ?? []).map((i) => i.material_id))];
  const { data: mats } = materialIds.length
    ? await supabase.from("materials").select("id, sku, name, unit").in("id", materialIds)
    : { data: [] as { id: string; sku: string; name: string; unit: string }[] };

  const matMap = Object.fromEntries((mats ?? []).map((m) => [m.id, m]));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/requests" className="text-xs font-medium text-cyan-400 hover:underline">
          ← All requests
        </Link>
        <Badge
          tone={
            req.status === "pending"
              ? "warning"
              : req.status === "approved"
                ? "info"
                : req.status === "fulfilled"
                  ? "success"
                  : req.status === "rejected"
                    ? "danger"
                    : "neutral"
          }
        >
          {req.status}
        </Badge>
      </div>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">{req.title}</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Requested by {requester?.full_name || requester?.email || "Unknown"}
          {project ? (
            <>
              {" "}
              · Project {project.code ? `${project.code} · ` : ""}
              {project.name}
            </>
          ) : null}
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          Opened {new Date(req.created_at).toLocaleString()}
        </p>
      </div>

      <ErrorBanner message={sp.error} />

      {req.requester_notes && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white">Requester context</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">{req.requester_notes}</p>
        </Card>
      )}

      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold text-white">Line items</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="py-2 pr-4">Material</th>
                <th className="py-2 pr-4">Requested</th>
                <th className="py-2">Fulfilled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {(items ?? []).map((it) => {
                const m = matMap[it.material_id];
                return (
                  <tr key={it.id}>
                    <td className="py-3 pr-4">
                      <span className="font-mono text-xs text-cyan-300">{m?.sku}</span>
                      <div className="text-zinc-100">{m?.name}</div>
                    </td>
                    <td className="py-3 pr-4 text-zinc-200">{Number(it.quantity).toLocaleString()}</td>
                    <td className="py-3 text-zinc-400">{Number(it.quantity_fulfilled).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {reviewer && req.status === "pending" && (
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Review</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <form action={updateRequestStatus} className="space-y-3 rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-4">
              <input type="hidden" name="request_id" value={id} />
              <input type="hidden" name="status" value="approved" />
              <Label htmlFor="approve_notes">Approver notes (optional)</Label>
              <Textarea id="approve_notes" name="review_notes" placeholder="Allocation, batch, substitutions…" />
              <Button type="submit" className="w-full">
                Approve
              </Button>
            </form>
            <form action={updateRequestStatus} className="space-y-3 rounded-xl border border-red-900/40 bg-red-950/20 p-4">
              <input type="hidden" name="request_id" value={id} />
              <input type="hidden" name="status" value="rejected" />
              <Label htmlFor="reject_notes">Reason</Label>
              <Textarea id="reject_notes" name="review_notes" required placeholder="Why this can’t be fulfilled now" />
              <Button type="submit" variant="danger" className="w-full">
                Reject
              </Button>
            </form>
          </div>
        </Card>
      )}

      {reviewer && req.status === "approved" && (
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Fulfillment</h3>
          <p className="mb-4 text-sm text-zinc-400">
            Mark fulfilled after pick/issue. Pair with stock-out transactions for full traceability.
          </p>
          <form action={updateRequestStatus} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="request_id" value={id} />
            <input type="hidden" name="status" value="fulfilled" />
            <div className="min-w-[200px] flex-1">
              <Label htmlFor="fulfill_notes">Notes</Label>
              <Input id="fulfill_notes" name="review_notes" placeholder="Pick ticket, carrier, etc." />
            </div>
            <Button type="submit" variant="secondary">
              Mark fulfilled
            </Button>
          </form>
        </Card>
      )}

      {req.review_notes && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white">Approver notes</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">{req.review_notes}</p>
        </Card>
      )}
    </div>
  );
}
