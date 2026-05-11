import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { canEditMaterials } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { createMaterial } from "@/app/actions/inventory";
import { Badge, Button, Card, Input, Label, Textarea } from "@/components/ui";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialEditDialog } from "@/components/MaterialEditDialog";
import { MaterialQrButton } from "@/components/MaterialQrButton";

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; highlight?: string }>;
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
  const staff = canEditMaterials(role);

  const { data: materialsAll } = await supabase
    .from("materials")
    .select("*")
    .order("name", { ascending: true });

  const highlight = params.highlight?.trim();
  const materials =
    highlight && materialsAll
      ? materialsAll.filter(
          (m) =>
            m.sku.toLowerCase() === highlight.toLowerCase() ||
            m.id === highlight ||
            m.name.toLowerCase().includes(highlight.toLowerCase())
        )
      : materialsAll;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Materials</h2>
        <p className="text-sm text-zinc-400">
          Master catalog with reorder targets. Premium: QR codes for fast floor lookups.
        </p>
      </div>

      <ErrorBanner message={params.error} />

      {highlight && (
        <div className="rounded-xl border border-cyan-900/50 bg-cyan-950/30 px-4 py-3 text-sm text-cyan-100">
          Filtered to matches for <span className="font-mono">{highlight}</span>
          {materials?.length === 0 && " — no rows. Clear the query string or scan another QR."}
          <Link href="/materials" className="ml-3 text-xs font-medium text-cyan-300 underline">
            Show all
          </Link>
        </div>
      )}

      {staff && (
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Add material</h3>
          <form action={createMaterial} className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" name="sku" placeholder="e.g. BOLT-M8-40" required />
            </div>
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" placeholder="Description on PO" required />
            </div>
            <div>
              <Label htmlFor="unit">Unit</Label>
              <Input id="unit" name="unit" placeholder="ea, m, kg" defaultValue="ea" />
            </div>
            <div>
              <Label htmlFor="reorder_level">Reorder level</Label>
              <Input
                id="reorder_level"
                name="reorder_level"
                type="number"
                min={0}
                step="1"
                defaultValue={0}
              />
            </div>
            <div>
              <Label htmlFor="default_unit_price">Default unit price (PO, ₱)</Label>
              <Input
                id="default_unit_price"
                name="default_unit_price"
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 12.50"
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="description">Notes</Label>
              <Textarea id="description" name="description" placeholder="Supplier, bin location, specs…" />
            </div>
            <div className="md:col-span-2">
              <Button type="submit">Save material</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h3 className="text-sm font-semibold text-white">Catalog</h3>
          <Link href="/reports" className="text-xs font-medium text-cyan-400 hover:underline">
            Export reports
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-950/80 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-5 py-3">SKU</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">On hand</th>
                <th className="px-5 py-3">Reorder</th>
                <th className="px-5 py-3">Status</th>
                {staff && <th className="px-5 py-3 text-right">Edit</th>}
                <th className="px-5 py-3 text-right">QR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {(materials ?? []).map((m) => {
                const low = m.quantity_on_hand <= m.reorder_level;
                return (
                  <tr key={m.id} className="hover:bg-zinc-900/50">
                    <td className="px-5 py-3 font-mono text-xs text-cyan-200">{m.sku}</td>
                    <td className="px-5 py-3 text-zinc-100">{m.name}</td>
                    <td className="px-5 py-3 text-zinc-200">
                      {Number(m.quantity_on_hand).toLocaleString()} {m.unit}
                    </td>
                    <td className="px-5 py-3 text-zinc-400">{Number(m.reorder_level).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      {low ? (
                        <Badge tone="warning">Low</Badge>
                      ) : (
                        <Badge tone="success">OK</Badge>
                      )}
                    </td>
                    {staff && (
                      <td className="px-5 py-3 text-right">
                        <MaterialEditDialog material={m} />
                      </td>
                    )}
                    <td className="px-5 py-3 text-right">
                      <MaterialQrButton sku={m.sku} name={m.name} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!materialsAll?.length && (
            <p className="px-5 py-10 text-center text-sm text-zinc-500">
              No materials yet. {staff ? "Add your first SKU above." : "Ask warehouse to seed the catalog."}
            </p>
          )}
          {!!materialsAll?.length && !materials?.length && (
            <p className="px-5 py-10 text-center text-sm text-zinc-500">No rows match this QR filter.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
