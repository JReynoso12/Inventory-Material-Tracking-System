import { createClient } from "@/lib/supabase/server";
import { canManageStock } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { recordStock } from "@/app/actions/inventory";
import { getNextStockInPoReference } from "@/lib/next-stock-in-reference";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Button, Card, Input, Label, Textarea } from "@/components/ui";

export default async function StockInPage({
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
  if (!canManageStock(role)) {
    return (
      <Card className="p-5">
        <p className="text-sm text-zinc-300">Stock movements are limited to warehouse staff and admins.</p>
      </Card>
    );
  }

  const [{ data: materials }, { data: projects }, nextPoReference] = await Promise.all([
    supabase.from("materials").select("id, sku, name, unit").order("name"),
    supabase.from("projects").select("id, name, code").order("name"),
    getNextStockInPoReference(supabase),
  ]);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Stock in</h2>
        <p className="text-sm text-zinc-400">Receive materials against a PO, delivery, or project return.</p>
      </div>
      <ErrorBanner message={params.error} />
      <Card className="p-5">
        <form action={recordStock} className="space-y-4">
          <input type="hidden" name="transaction_type" value="stock_in" />
          <div>
            <Label htmlFor="material_id">Material</Label>
            <select
              id="material_id"
              name="material_id"
              required
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500/40"
            >
              <option value="">Select…</option>
              {(materials ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.sku} — {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="quantity">Quantity</Label>
            <Input id="quantity" name="quantity" type="number" min={0.0001} step="any" required />
          </div>
          <div>
            <Label htmlFor="project_id">Project (optional)</Label>
            <select
              id="project_id"
              name="project_id"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500/40"
            >
              <option value="">—</option>
              {(projects ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code ? `${p.code} · ` : ""}
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="reference">Reference</Label>
            <Input
              id="reference"
              name="reference"
              defaultValue={nextPoReference}
              placeholder="PO-10, PO-11…"
              className="font-mono"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Pre-filled with the next PO number. Clear to auto-pick on save, or replace with your own reference.
            </p>
          </div>
          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" name="notes" />
          </div>
          <Button type="submit" className="w-full">
            Record stock in
          </Button>
        </form>
      </Card>
    </div>
  );
}
