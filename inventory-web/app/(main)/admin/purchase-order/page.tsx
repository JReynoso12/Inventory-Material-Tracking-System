import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/roles";
import type { UserRole } from "@/types/database";
import { Card } from "@/components/ui";
import { PurchaseOrderSlip } from "@/components/purchase-order/PurchaseOrderSlip";

export default async function AdminPurchaseOrderPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user!.id)
    .maybeSingle();

  const role = (profile?.role ?? "engineer") as UserRole;

  if (!isAdmin(role)) {
    return (
      <Card className="p-5">
        <p className="text-sm text-zinc-300">Purchase orders can only be created by admins.</p>
      </Card>
    );
  }

  const defaultReqBy = profile?.full_name || profile?.email || "";

  const { data: materials } = await supabase
    .from("materials")
    .select("id, sku, name, description, unit, default_unit_price")
    .order("name", { ascending: true });

  return (
    <PurchaseOrderSlip
      defaultRequisitionedBy={defaultReqBy}
      materials={(materials ?? []).map((m) => ({
        id: m.id,
        sku: m.sku,
        name: m.name,
        description: m.description,
        unit: m.unit,
        default_unit_price: m.default_unit_price,
      }))}
    />
  );
}
