"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { updateMaterial } from "@/app/actions/inventory";
import type { Database } from "@/types/database";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from "@/components/ui";

type MaterialRow = Database["public"]["Tables"]["materials"]["Row"];

export function MaterialEditDialog({ material }: { material: MaterialRow }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const priceDefault =
    material.default_unit_price != null && Number.isFinite(Number(material.default_unit_price))
      ? String(material.default_unit_price)
      : undefined;

  const modal =
    open && mounted ? (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <Card
          className="max-h-[90vh] w-full max-w-lg overflow-y-auto border-zinc-700 shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <CardHeader className="border-b border-zinc-800">
            <CardTitle id={titleId} className="font-mono text-lg tracking-tight text-white">
              {material.sku}
            </CardTitle>
            <p className="text-xs font-medium text-zinc-500">Edit material</p>
            <p className="text-xs text-zinc-500">
              On-hand quantity is not edited here—use{" "}
              <span className="text-zinc-400">Stock In / Stock Out</span>.
            </p>
          </CardHeader>
          <CardContent className="pt-4">
            <form action={updateMaterial} className="grid gap-4">
              <input type="hidden" name="material_id" value={material.id} />
              <div>
                <Label htmlFor={`${material.id}-sku`}>SKU</Label>
                <Input id={`${material.id}-sku`} name="sku" required defaultValue={material.sku} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor={`${material.id}-name`}>Name</Label>
                <Input id={`${material.id}-name`} name="name" required defaultValue={material.name} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor={`${material.id}-unit`}>Unit</Label>
                <Input id={`${material.id}-unit`} name="unit" defaultValue={material.unit} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor={`${material.id}-reorder`}>Reorder level</Label>
                <Input
                  id={`${material.id}-reorder`}
                  name="reorder_level"
                  type="number"
                  min={0}
                  step="1"
                  defaultValue={Number(material.reorder_level)}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor={`${material.id}-price`}>Default unit price (PO, ₱)</Label>
                <Input
                  id={`${material.id}-price`}
                  name="default_unit_price"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 12.50 (leave empty for none)"
                  className="mt-1.5"
                  {...(priceDefault !== undefined ? { defaultValue: priceDefault } : {})}
                />
              </div>
              <div>
                <Label htmlFor={`${material.id}-desc`}>Notes</Label>
                <Textarea
                  id={`${material.id}-desc`}
                  name="description"
                  defaultValue={material.description ?? ""}
                  className="mt-1.5"
                  placeholder="Supplier, bin location, specs…"
                />
              </div>
              <p className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-xs text-zinc-400">
                On hand:{" "}
                <span className="font-medium text-zinc-200">
                  {Number(material.quantity_on_hand).toLocaleString()} {material.unit}
                </span>
              </p>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save changes</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    ) : null;

  return (
    <>
      <Button type="button" variant="ghost" className="text-xs text-cyan-400 hover:text-cyan-300" onClick={() => setOpen(true)}>
        Edit
      </Button>
      {mounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
