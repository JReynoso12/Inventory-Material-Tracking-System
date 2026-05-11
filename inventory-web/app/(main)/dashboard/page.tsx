import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { canReviewRequests } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import {
  DashboardMovementAreaChart,
  type MovementChartPoint,
} from "@/components/dashboard/DashboardMovementAreaChart";

function buildLast30DaysMovement(
  rows: { transaction_type: string; quantity: number | string; created_at: string }[] | null
): MovementChartPoint[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const points: MovementChartPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const date = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    points.push({ date, label, stockIn: 0, stockOut: 0 });
  }
  const byDate = new Map(points.map((p) => [p.date, p]));
  for (const t of rows ?? []) {
    const day = t.created_at.slice(0, 10);
    const row = byDate.get(day);
    if (!row) continue;
    const q = Number(t.quantity);
    if (t.transaction_type === "stock_in") row.stockIn += q;
    else if (t.transaction_type === "stock_out") row.stockOut += q;
  }
  return points;
}

export default async function DashboardPage() {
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

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const [{ data: materials }, { data: recentTxRaw }, { data: pendingReqs }, { data: txForChart }] =
    await Promise.all([
    supabase.from("materials").select("id, quantity_on_hand, reorder_level, name, sku").order("name"),
    supabase
      .from("inventory_transactions")
      .select("id, transaction_type, quantity, created_at, material_id, project_id")
      .order("created_at", { ascending: false })
      .limit(10),
    canReviewRequests(role)
      ? supabase
          .from("material_requests")
          .select("id, title, status, created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: null as null }),
    supabase
      .from("inventory_transactions")
      .select("transaction_type, quantity, created_at")
      .gte("created_at", thirtyDaysAgo.toISOString())
      .order("created_at", { ascending: true }),
  ]);

  const movementChartData = buildLast30DaysMovement(txForChart ?? []);

  const matIds = [...new Set((recentTxRaw ?? []).map((t) => t.material_id))];
  const projIds = [...new Set((recentTxRaw ?? []).map((t) => t.project_id).filter(Boolean))] as string[];

  const [{ data: matRows }, { data: projRows }] = await Promise.all([
    matIds.length
      ? supabase.from("materials").select("id, name, sku").in("id", matIds)
      : Promise.resolve({ data: [] as { id: string; name: string; sku: string }[] }),
    projIds.length
      ? supabase.from("projects").select("id, name").in("id", projIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);

  const matLookup = Object.fromEntries((matRows ?? []).map((m) => [m.id, m]));
  const projLookup = Object.fromEntries((projRows ?? []).map((p) => [p.id, p]));

  const recentTx = (recentTxRaw ?? []).map((t) => ({
    ...t,
    material: matLookup[t.material_id],
    project: t.project_id ? projLookup[t.project_id] : undefined,
  }));

  const list = materials ?? [];
  const lowStock = list.filter((m) => m.quantity_on_hand <= m.reorder_level);
  const totalSkus = list.length;
  const totalOnHand = list.reduce((s, m) => s + Number(m.quantity_on_hand), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Dashboard</h2>
          <p className="text-sm text-zinc-400">
            Live snapshot of stock health, movement, and open approvals.
          </p>
        </div>
        {lowStock.length > 0 && (
          <Badge tone="warning">
            {lowStock.length} low-stock {lowStock.length === 1 ? "SKU" : "SKUs"}
          </Badge>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">Tracked materials</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums tracking-tight text-white">{totalSkus}</p>
            <CardDescription className="mt-1 text-xs">Unique SKUs in the catalog</CardDescription>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">Units on hand</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums tracking-tight text-white">{totalOnHand.toLocaleString()}</p>
            <CardDescription className="mt-1 text-xs">Summed across all materials</CardDescription>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">Low-stock alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums tracking-tight text-amber-200">{lowStock.length}</p>
            <CardDescription className="mt-1 text-xs">At or below reorder level</CardDescription>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">Pending requests</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums tracking-tight text-cyan-200">
              {pendingReqs?.length ?? "—"}
            </p>
            <CardDescription className="mt-1 text-xs">
              {canReviewRequests(role) ? "Awaiting warehouse / admin" : "Visible to approvers"}
            </CardDescription>
          </CardContent>
        </Card>
      </div>

      <DashboardMovementAreaChart data={movementChartData} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-sm font-semibold">Low-stock materials</CardTitle>
            <Link href="/materials" className="text-xs font-medium text-cyan-400 hover:underline">
              View catalog
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {lowStock.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">All materials are above their reorder levels.</p>
            ) : (
              <ul className="divide-y divide-[var(--card-border)]">
                {lowStock.slice(0, 8).map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium text-zinc-100">{m.name}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{m.sku}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-amber-200">{Number(m.quantity_on_hand).toLocaleString()} on hand</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Reorder at {Number(m.reorder_level).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-sm font-semibold">Recent transactions</CardTitle>
            <Link href="/transactions" className="text-xs font-medium text-cyan-400 hover:underline">
              Full log
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {!recentTx?.length ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                No movements yet. Record stock in to get started.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--card-border)]">
                {recentTx.map((t) => {
                  const mat = t.material;
                  const proj = t.project;
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-medium text-zinc-100">{mat?.name ?? "Material"}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {t.transaction_type === "stock_in" ? "Stock in" : "Stock out"}
                          {proj?.name ? ` · ${proj.name}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-zinc-200">±{Number(t.quantity).toLocaleString()}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {new Date(t.created_at).toLocaleString()}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {canReviewRequests(role) && pendingReqs && pendingReqs.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-sm font-semibold">Approvals queue</CardTitle>
            <Link href="/requests" className="text-xs font-medium text-cyan-400 hover:underline">
              Open requests
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="divide-y divide-[var(--card-border)]">
              {pendingReqs.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-zinc-100">{r.title}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Submitted {new Date(r.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Link
                    href={`/requests/${r.id}`}
                    className="rounded-lg border border-zinc-700 px-3 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-600"
                  >
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
