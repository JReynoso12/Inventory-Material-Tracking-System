import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import { ExportReports } from "@/components/ExportReports";

export default async function ReportsPage() {
  const supabase = await createClient();

  const { data: materials } = await supabase
    .from("materials")
    .select("sku, name, unit, quantity_on_hand, reorder_level")
    .order("sku");

  const { data: tx } = await supabase
    .from("inventory_transactions")
    .select("created_at, transaction_type, quantity, reference, material_id")
    .order("created_at", { ascending: false })
    .limit(500);

  const ids = [...new Set((tx ?? []).map((t) => t.material_id))];
  const { data: mats } = ids.length
    ? await supabase.from("materials").select("id, sku, name").in("id", ids)
    : { data: [] as { id: string; sku: string; name: string }[] };

  const map = Object.fromEntries((mats ?? []).map((m) => [m.id, m]));

  const transactions = (tx ?? []).map((t) => {
    const m = map[t.material_id];
    return {
      created_at: t.created_at,
      transaction_type: t.transaction_type,
      quantity: t.quantity,
      sku: m?.sku ?? "",
      material_name: m?.name ?? "",
      reference: t.reference,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Reports</h2>
        <p className="text-sm text-zinc-400">
          Exportable snapshots for leadership reviews, audits, and customer documentation packages.
        </p>
      </div>
      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold text-white">Exports</h3>
        <ExportReports materials={materials ?? []} transactions={transactions} />
      </Card>
    </div>
  );
}
