import { createClient } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui";

export default async function TransactionsPage() {
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("inventory_transactions")
    .select(
      "id, transaction_type, quantity, reference, notes, created_at, material_id, project_id"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  const materialIds = [...new Set((rows ?? []).map((r) => r.material_id))];
  const projectIds = [...new Set((rows ?? []).map((r) => r.project_id).filter(Boolean))] as string[];

  const [{ data: mats }, { data: projs }] = await Promise.all([
    materialIds.length
      ? supabase.from("materials").select("id, sku, name").in("id", materialIds)
      : Promise.resolve({ data: [] as { id: string; sku: string; name: string }[] }),
    projectIds.length
      ? supabase.from("projects").select("id, name, code").in("id", projectIds)
      : Promise.resolve({ data: [] as { id: string; name: string; code: string | null }[] }),
  ]);

  const matMap = Object.fromEntries((mats ?? []).map((m) => [m.id, m]));
  const projMap = Object.fromEntries((projs ?? []).map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Transaction log</h2>
        <p className="text-sm text-zinc-400">
          Immutable history of stock in and stock out events for audits and project traceability.
        </p>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-950/80 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {(rows ?? []).map((r) => {
                const m = matMap[r.material_id];
                const p = r.project_id ? projMap[r.project_id] : undefined;
                return (
                  <tr key={r.id} className="hover:bg-zinc-900/40">
                    <td className="px-5 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={r.transaction_type === "stock_in" ? "info" : "neutral"}>
                        {r.transaction_type === "stock_in" ? "In" : "Out"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-zinc-100">
                      <span className="font-mono text-xs text-cyan-300">{m?.sku}</span>
                      <span className="ml-2">{m?.name}</span>
                    </td>
                    <td className="px-5 py-3 text-zinc-200">{Number(r.quantity).toLocaleString()}</td>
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
                    <td className="max-w-[200px] truncate px-5 py-3 text-xs text-zinc-500">
                      {r.reference || r.notes || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows?.length && (
            <p className="px-5 py-12 text-center text-sm text-zinc-500">No transactions recorded yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
