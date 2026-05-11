"use client";

import { useMemo } from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Button } from "@/components/ui";

type MaterialRow = {
  sku: string;
  name: string;
  unit: string;
  quantity_on_hand: number;
  reorder_level: number;
};

type TxRow = {
  created_at: string;
  transaction_type: string;
  quantity: number;
  sku: string;
  material_name: string;
  reference: string | null;
};

export function ExportReports({
  materials,
  transactions,
}: {
  materials: MaterialRow[];
  transactions: TxRow[];
}) {
  const lowStock = useMemo(
    () => materials.filter((m) => m.quantity_on_hand <= m.reorder_level),
    [materials]
  );

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(
      materials.map((m) => ({
        SKU: m.sku,
        Name: m.name,
        Unit: m.unit,
        OnHand: m.quantity_on_hand,
        Reorder: m.reorder_level,
        Status: m.quantity_on_hand <= m.reorder_level ? "LOW" : "OK",
      }))
    );
    XLSX.utils.book_append_sheet(wb, ws1, "Materials");
    const ws2 = XLSX.utils.json_to_sheet(
      transactions.map((t) => ({
        When: t.created_at,
        Type: t.transaction_type,
        SKU: t.sku,
        Material: t.material_name,
        Qty: t.quantity,
        Reference: t.reference ?? "",
      }))
    );
    XLSX.utils.book_append_sheet(wb, ws2, "Transactions");
    XLSX.writeFile(wb, `forge-stock-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  function exportPdfSummary() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("ForgeStock — inventory snapshot", 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated ${new Date().toLocaleString()}`, 14, 26);

    autoTable(doc, {
      startY: 34,
      head: [["SKU", "Name", "On hand", "Reorder", "Status"]],
      body: materials.map((m) => [
        m.sku,
        m.name,
        String(m.quantity_on_hand),
        String(m.reorder_level),
        m.quantity_on_hand <= m.reorder_level ? "LOW" : "OK",
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [8, 145, 178] },
    });

    doc.addPage();
    doc.setFontSize(14);
    doc.text("Low-stock watch list", 14, 18);
    autoTable(doc, {
      startY: 26,
      head: [["SKU", "Name", "On hand", "Reorder"]],
      body: lowStock.map((m) => [
        m.sku,
        m.name,
        String(m.quantity_on_hand),
        String(m.reorder_level),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [180, 83, 9] },
    });

    doc.save(`forge-stock-summary-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button type="button" variant="secondary" onClick={exportExcel}>
        Download Excel
      </Button>
      <Button type="button" variant="secondary" onClick={exportPdfSummary}>
        Download PDF summary
      </Button>
      <p className="w-full text-xs text-zinc-500">
        Premium-ready exports for finance and project controls—includes full materials grid and transaction
        history in Excel.
      </p>
    </div>
  );
}
