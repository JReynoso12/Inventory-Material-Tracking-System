"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getNextStockInPoReference } from "@/lib/next-stock-in-reference";

function errParam(msg: string) {
  return encodeURIComponent(msg.slice(0, 200));
}

export async function createMaterial(formData: FormData) {
  const supabase = await createClient();
  const sku = String(formData.get("sku") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "ea").trim() || "ea";
  const description = String(formData.get("description") ?? "").trim() || null;
  const reorder_level = Number(formData.get("reorder_level") ?? 0);
  const default_unit_price_raw = String(formData.get("default_unit_price") ?? "").trim();
  const default_unit_price_parsed = Number.parseFloat(default_unit_price_raw);
  const default_unit_price =
    default_unit_price_raw === "" || !Number.isFinite(default_unit_price_parsed)
      ? null
      : default_unit_price_parsed;

  if (!sku || !name) {
    redirect(`/materials?error=${errParam("SKU and name are required")}`);
  }

  const { error } = await supabase.from("materials").insert({
    sku,
    name,
    unit,
    description,
    reorder_level: Number.isFinite(reorder_level) ? reorder_level : 0,
    default_unit_price,
  });

  if (error) {
    redirect(`/materials?error=${errParam(error.message)}`);
  }
  revalidatePath("/materials");
  revalidatePath("/dashboard");
  redirect("/materials");
}

export async function updateMaterial(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("material_id") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "ea").trim() || "ea";
  const description = String(formData.get("description") ?? "").trim() || null;
  const reorder_level = Number(formData.get("reorder_level") ?? 0);
  const default_unit_price_raw = String(formData.get("default_unit_price") ?? "").trim();
  const default_unit_price_parsed = Number.parseFloat(default_unit_price_raw);
  const default_unit_price =
    default_unit_price_raw === "" || !Number.isFinite(default_unit_price_parsed)
      ? null
      : default_unit_price_parsed;

  if (!id) {
    redirect(`/materials?error=${errParam("Missing material")}`);
  }
  if (!sku || !name) {
    redirect(`/materials?error=${errParam("SKU and name are required")}`);
  }

  const { error } = await supabase
    .from("materials")
    .update({
      sku,
      name,
      unit,
      description,
      reorder_level: Number.isFinite(reorder_level) ? reorder_level : 0,
      default_unit_price,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    redirect(`/materials?error=${errParam(error.message)}`);
  }
  revalidatePath("/materials");
  revalidatePath("/dashboard");
  revalidatePath("/admin/purchase-order");
  redirect(`/materials?highlight=${encodeURIComponent(sku)}`);
}

export async function recordStock(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const material_id = String(formData.get("material_id") ?? "");
  const transaction_type = String(formData.get("transaction_type") ?? "") as "stock_in" | "stock_out";
  const quantity = Number(formData.get("quantity") ?? 0);
  let reference = String(formData.get("reference") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (transaction_type === "stock_in" && !reference) {
    reference = await getNextStockInPoReference(supabase);
  }

  if (!material_id || (transaction_type !== "stock_in" && transaction_type !== "stock_out")) {
    redirect(`/stock/${transaction_type === "stock_out" ? "out" : "in"}?error=${errParam("Invalid form")}`);
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    redirect(`/stock/${transaction_type === "stock_out" ? "out" : "in"}?error=${errParam("Quantity must be positive")}`);
  }

  const { error } = await supabase.from("inventory_transactions").insert({
    material_id,
    transaction_type,
    quantity,
    reference,
    project_id: project_id || null,
    notes,
    created_by: user.id,
  });

  const path = transaction_type === "stock_out" ? "/stock/out" : "/stock/in";

  if (error) {
    redirect(`${path}?error=${errParam(error.message)}`);
  }
  revalidatePath(path);
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/materials");
  redirect(path);
}

export async function updateUserRole(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "") as "admin" | "warehouse_staff" | "engineer";
  if (!id || !["admin", "warehouse_staff", "engineer"].includes(role)) {
    redirect("/admin/users?error=" + errParam("Invalid role update"));
  }

  const { error } = await supabase.from("profiles").update({ role, updated_at: new Date().toISOString() }).eq("id", id);

  if (error) {
    redirect("/admin/users?error=" + errParam(error.message));
  }
  revalidatePath("/admin/users");
  // Bust cached (main) layout so the sidebar picks up the new role (including self-updates).
  revalidatePath("/", "layout");
  redirect("/admin/users");
}

export async function updateRequestStatus(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("request_id") ?? "");
  const status = String(formData.get("status") ?? "") as
    | "approved"
    | "rejected"
    | "fulfilled"
    | "pending";
  const review_notes = String(formData.get("review_notes") ?? "").trim() || null;

  if (!id || !["approved", "rejected", "fulfilled", "pending"].includes(status)) {
    redirect("/requests?error=" + errParam("Invalid request"));
  }

  const { error } = await supabase
    .from("material_requests")
    .update({
      status,
      review_notes,
      reviewed_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    redirect(`/requests/${id}?error=${errParam(error.message)}`);
  }
  revalidatePath("/requests");
  revalidatePath(`/requests/${id}`);
  revalidatePath("/dashboard");
  redirect(`/requests/${id}`);
}
