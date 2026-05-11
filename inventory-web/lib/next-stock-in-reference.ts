import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const PO_REF = /^PO-(\d+)$/;

/**
 * Next stock-in reference in the form PO-10, PO-11, …
 * Uses the highest existing PO-######## among stock_in rows, or PO-10 if none.
 */
export async function getNextStockInPoReference(
  supabase: SupabaseClient<Database>
): Promise<string> {
  const { data, error } = await supabase
    .from("inventory_transactions")
    .select("reference")
    .eq("transaction_type", "stock_in")
    .like("reference", "PO-%");

  if (error) {
    return "PO-10";
  }

  let maxNum = 9;
  for (const row of data ?? []) {
    const ref = row.reference;
    if (!ref) continue;
    const match = ref.match(PO_REF);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n)) maxNum = Math.max(maxNum, n);
    }
  }
  return `PO-${maxNum + 1}`;
}
