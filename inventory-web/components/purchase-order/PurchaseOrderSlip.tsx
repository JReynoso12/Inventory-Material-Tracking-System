"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, cn, Input, Label } from "@/components/ui";
import { formatMoney } from "@/lib/format-money";
import { buildPurchaseOrderGmailComposeUrl, type PurchaseOrderEmailState } from "@/lib/purchase-order-mailto";

const LINE_COUNT = 12;

export type PoMaterialRow = {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  default_unit_price: number | null;
};

type Line = { quantity: string; description: string; unitPrice: string };

type PickedRow = { on: boolean; qty: string };

function parseNum(s: string) {
  const n = Number.parseFloat(s.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function emptyLines(): Line[] {
  return Array.from({ length: LINE_COUNT }, () => ({ quantity: "", description: "", unitPrice: "" }));
}

function lineDescription(m: PoMaterialRow) {
  const main = `[${m.sku}] ${m.name}`;
  const unit = m.unit ? ` (${m.unit})` : "";
  const desc = m.description?.trim() ? ` — ${m.description.trim()}` : "";
  return `${main}${unit}${desc}`;
}

function subtotalFromLines(lines: Line[]) {
  return lines.reduce((sum, l) => sum + parseNum(l.quantity) * parseNum(l.unitPrice), 0);
}

export function PurchaseOrderSlip({
  defaultRequisitionedBy = "",
  materials = [],
}: {
  defaultRequisitionedBy?: string;
  materials?: PoMaterialRow[];
}) {
  useEffect(() => {
    const onBefore = () => document.documentElement.classList.add("for-purchase-order-print");
    const onAfter = () => document.documentElement.classList.remove("for-purchase-order-print");
    window.addEventListener("beforeprint", onBefore);
    window.addEventListener("afterprint", onAfter);
    return () => {
      window.removeEventListener("beforeprint", onBefore);
      window.removeEventListener("afterprint", onAfter);
      document.documentElement.classList.remove("for-purchase-order-print");
    };
  }, []);

  const [companyName, setCompanyName] = useState("COMPANY NAME");
  const [companyAddress, setCompanyAddress] = useState("Your Address");
  const [companyCity, setCompanyCity] = useState("City, State, Zip");
  const [companyPhone, setCompanyPhone] = useState("Phone: 777-123-4567");

  const [vendorName, setVendorName] = useState("");
  const [vendorCompany, setVendorCompany] = useState("");
  const [vendorAddress, setVendorAddress] = useState("");
  const [vendorCity, setVendorCity] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");

  const [shipName, setShipName] = useState("");
  const [shipCompany, setShipCompany] = useState("");
  const [shipAddress, setShipAddress] = useState("");
  const [shipCity, setShipCity] = useState("");
  const [shipPhone, setShipPhone] = useState("");

  const [poDate, setPoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [requisitionedBy, setRequisitionedBy] = useState(defaultRequisitionedBy);
  const [fobPoint, setFobPoint] = useState("");
  const [terms, setTerms] = useState("");

  const [lines, setLines] = useState<Line[]>(() => emptyLines());

  const [comments, setComments] = useState("");
  const [tax, setTax] = useState("");
  const [shipping, setShipping] = useState("");

  const [poTaxPercent, setPoTaxPercent] = useState("0");
  const [poShipping, setPoShipping] = useState("0");
  const [picked, setPicked] = useState<Record<string, PickedRow>>({});
  const [pickerNote, setPickerNote] = useState<string | null>(null);
  const [clientEmail, setClientEmail] = useState("");

  const materialIdsKey = materials.map((m) => m.id).join(",");

  useEffect(() => {
    setPicked((prev) => {
      const next: Record<string, PickedRow> = {};
      for (const m of materials) {
        next[m.id] = prev[m.id] ?? { on: false, qty: "1" };
      }
      return next;
    });
  }, [materialIdsKey, materials]); // materials: catalog rows for picked keys (stable after load)

  const lineTotals = useMemo(
    () =>
      lines.map((l) => {
        const q = parseNum(l.quantity);
        const p = parseNum(l.unitPrice);
        return q * p;
      }),
    [lines]
  );

  const subtotal = useMemo(() => lineTotals.reduce((a, b) => a + b, 0), [lineTotals]);
  const taxAmt = parseNum(tax);
  const shipAmt = parseNum(shipping);
  const grandTotal = subtotal + taxAmt + shipAmt;

  const applyFooterFromLines = useCallback(
    (nextLines: Line[]) => {
      const sub = subtotalFromLines(nextLines);
      const pct = parseNum(poTaxPercent);
      const ship = parseNum(poShipping);
      setTax((sub * (pct / 100)).toFixed(2));
      setShipping(ship.toFixed(2));
    },
    [poTaxPercent, poShipping]
  );

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  }

  function togglePicked(id: string) {
    setPicked((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { on: false, qty: "1" }), on: !(prev[id]?.on ?? false) },
    }));
  }

  function setPickedQty(id: string, qty: string) {
    setPicked((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { on: false, qty: "1" }), qty },
    }));
  }

  function addSelectedToPo() {
    setPickerNote(null);
    const order = materials.filter((m) => picked[m.id]?.on);
    if (order.length === 0) {
      setPickerNote("Select at least one material.");
      return;
    }
    if (order.length > LINE_COUNT) {
      setPickerNote(`Only the first ${LINE_COUNT} selected rows fit on the slip.`);
    }
    const next = emptyLines();
    order.slice(0, LINE_COUNT).forEach((m, i) => {
      const row = picked[m.id] ?? { on: true, qty: "1" };
      const qty = row.qty.trim() || "1";
      next[i] = {
        quantity: qty,
        description: lineDescription(m),
        unitPrice: m.default_unit_price != null && Number.isFinite(Number(m.default_unit_price))
          ? String(m.default_unit_price)
          : "",
      };
    });
    setLines(next);
    applyFooterFromLines(next);
  }

  function handlePrint() {
    window.print();
  }

  function handleEmailToClient() {
    const snapshot: PurchaseOrderEmailState = {
      companyName,
      companyAddress,
      companyCity,
      companyPhone,
      vendorName,
      vendorCompany,
      vendorAddress,
      vendorCity,
      vendorPhone,
      shipName,
      shipCompany,
      shipAddress,
      shipCity,
      shipPhone,
      poDate,
      requisitionedBy,
      fobPoint,
      terms,
      lines: lines.map((l, i) => ({
        quantity: l.quantity,
        description: l.description,
        unitPrice: l.unitPrice,
        lineTotal: lineTotals[i] ?? 0,
      })),
      comments,
      subtotal,
      taxAmount: taxAmt,
      shipAmount: shipAmt,
      grandTotal,
    };
    const url = buildPurchaseOrderGmailComposeUrl(clientEmail, snapshot);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const cellInput =
    "w-full min-h-[1.5rem] border-0 bg-transparent px-1 py-0.5 text-sm text-black outline-none print:shadow-none";

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">Purchase order slip</h2>
            <p className="text-sm text-zinc-400">
              Pick catalog lines, set tax % and shipping, then add to the slip. Finish the layout before printing or
              saving as PDF.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => applyFooterFromLines(lines)}>
              Recalc tax & shipping
            </Button>
            <Button type="button" onClick={handlePrint}>
              Print / Save as PDF
            </Button>
          </div>
        </div>

        <Card className="print:hidden border border-cyan-900/40 bg-cyan-950/20 p-4">
          <h3 className="text-sm font-semibold text-cyan-100">Send the slip with the real layout (PDF)</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Gmail can only pre-fill plain text. To send the bordered slip exactly as on screen, save it as a PDF and
            attach it.
          </p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-zinc-200">
            <li>
              Click <span className="font-medium text-white">Print / Save as PDF</span> above. In the print dialog,
              choose <span className="font-medium text-white">Save as PDF</span> (Chrome / Edge) or{" "}
              <span className="font-medium text-white">Microsoft Print to PDF</span>, then save the file.
            </li>
            <li>
              Use <span className="font-medium text-white">Email slip to client</span> below to open Gmail with a
              short summary—or start a new message yourself.
            </li>
            <li>
              In Gmail, use the paperclip and <span className="font-medium text-white">attach the PDF</span> you saved.
              Recipients see the full slip styling from the attachment.
            </li>
          </ol>
        </Card>

        <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/40 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 sm:max-w-md">
            <Label htmlFor="po-client-email">Client email</Label>
            <Input
              id="po-client-email"
              type="email"
              autoComplete="email"
              placeholder="client@example.com (optional)"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="mt-1.5"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Opens <span className="text-zinc-300">Gmail</span> with a plain-text summary—attach your{" "}
              <span className="text-zinc-300">Save as PDF</span> file for the real slip. Sign in to Google in this
              browser.
            </p>
          </div>
          <Button type="button" variant="secondary" className="shrink-0" onClick={handleEmailToClient}>
            Email slip to client
          </Button>
        </div>
      </div>

      {materials.length > 0 && (
        <Card className="print:hidden space-y-4 border-zinc-800 p-5">
          <h3 className="text-sm font-semibold text-white">Fill from materials</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="po-tax-pct">Tax rate (% of subtotal)</Label>
              <Input
                id="po-tax-pct"
                className="mt-1.5"
                type="number"
                min={0}
                step="0.01"
                value={poTaxPercent}
                onChange={(e) => setPoTaxPercent(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="po-shipping">Shipping (flat ₱ amount)</Label>
              <Input
                id="po-shipping"
                className="mt-1.5"
                type="number"
                min={0}
                step="0.01"
                value={poShipping}
                onChange={(e) => setPoShipping(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            Unit price comes from each material&apos;s <span className="font-mono text-cyan-400">default unit price</span>{" "}
            (Materials → add/edit). Leave blank there to type price on the slip.
          </p>
          <div className="max-h-64 overflow-auto rounded-lg border border-zinc-800">
            <table className="min-w-full text-left text-sm">
              <thead className="sticky top-0 bg-zinc-950 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="w-10 px-3 py-2" />
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="w-24 px-3 py-2">Qty</th>
                  <th className="w-28 px-3 py-2 text-right">Default (₱)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {materials.map((m) => {
                  const pr = picked[m.id] ?? { on: false, qty: "1" };
                  return (
                    <tr key={m.id} className="hover:bg-zinc-900/40">
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={pr.on}
                          onChange={() => togglePicked(m.id)}
                          className="rounded border-zinc-600"
                          aria-label={`Select ${m.sku}`}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-cyan-200">{m.sku}</td>
                      <td className="px-3 py-2 text-zinc-200">{m.name}</td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 py-1 text-xs"
                          type="number"
                          min={0}
                          step="any"
                          value={pr.qty}
                          onChange={(e) => setPickedQty(m.id, e.target.value)}
                          disabled={!pr.on}
                          aria-label={`Quantity for ${m.sku}`}
                        />
                      </td>
                      <td className="px-3 py-2 text-right text-zinc-400">
                        {m.default_unit_price != null && Number.isFinite(Number(m.default_unit_price))
                          ? formatMoney(Number(m.default_unit_price))
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pickerNote && <p className="text-sm text-amber-200">{pickerNote}</p>}
          <Button type="button" onClick={addSelectedToPo}>
            Add selected to slip
          </Button>
        </Card>
      )}

      <div
        id="purchase-order-print-root"
        className={cn(
          "mx-auto max-w-[8.5in] bg-white p-6 text-black shadow-xl print:shadow-none print:max-w-none",
          "print:p-0 print:m-0"
        )}
      >
        <div className="border border-black text-[13px] leading-snug">
          {/* Header */}
          <div className="flex justify-between gap-4 border-b border-black p-3">
            <div className="min-w-0 flex-1 space-y-1">
              <input
                className={cn(cellInput, "font-bold")}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                aria-label="Company name"
              />
              <input
                className={cellInput}
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                aria-label="Company address"
              />
              <input
                className={cellInput}
                value={companyCity}
                onChange={(e) => setCompanyCity(e.target.value)}
                aria-label="Company city state zip"
              />
              <input
                className={cellInput}
                value={companyPhone}
                onChange={(e) => setCompanyPhone(e.target.value)}
                aria-label="Company phone"
              />
            </div>
            <div className="shrink-0 self-start pt-1">
              <p className="text-right text-2xl font-bold tracking-tight">Purchase Order</p>
            </div>
          </div>

          {/* To / Ship To */}
          <div className="grid grid-cols-2 border-b border-black">
            <div className="border-r border-black">
              <div className="bg-[#d9d9d9] px-2 py-1 font-bold">To:</div>
              <div className="space-y-1 p-2">
                <LabeledField label="Name" value={vendorName} onChange={setVendorName} className={cellInput} />
                <LabeledField label="Company" value={vendorCompany} onChange={setVendorCompany} className={cellInput} />
                <LabeledField label="Address" value={vendorAddress} onChange={setVendorAddress} className={cellInput} />
                <LabeledField label="City, State, Zip" value={vendorCity} onChange={setVendorCity} className={cellInput} />
                <LabeledField label="Phone" value={vendorPhone} onChange={setVendorPhone} className={cellInput} />
              </div>
            </div>
            <div>
              <div className="bg-[#d9d9d9] px-2 py-1 font-bold">Ship To:</div>
              <div className="space-y-1 p-2">
                <LabeledField label="Name" value={shipName} onChange={setShipName} className={cellInput} />
                <LabeledField label="Company" value={shipCompany} onChange={setShipCompany} className={cellInput} />
                <LabeledField label="Address" value={shipAddress} onChange={setShipAddress} className={cellInput} />
                <LabeledField label="City, State, Zip" value={shipCity} onChange={setShipCity} className={cellInput} />
                <LabeledField label="Phone" value={shipPhone} onChange={setShipPhone} className={cellInput} />
              </div>
            </div>
          </div>

          {/* Order ref row */}
          <table className="w-full border-collapse border-b border-black text-left">
            <thead>
              <tr className="bg-[#d9d9d9]">
                <th className="border-r border-black px-2 py-1 font-bold">Date</th>
                <th className="border-r border-black px-2 py-1 font-bold">Requisitioned By</th>
                <th className="border-r border-black px-2 py-1 font-bold">F.O.B. Point</th>
                <th className="px-2 py-1 font-bold">Terms</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-r border-black p-0 align-top">
                  <input type="date" className={cellInput} value={poDate} onChange={(e) => setPoDate(e.target.value)} />
                </td>
                <td className="border-r border-black p-0 align-top">
                  <input className={cellInput} value={requisitionedBy} onChange={(e) => setRequisitionedBy(e.target.value)} />
                </td>
                <td className="border-r border-black p-0 align-top">
                  <input className={cellInput} value={fobPoint} onChange={(e) => setFobPoint(e.target.value)} />
                </td>
                <td className="p-0 align-top">
                  <input className={cellInput} value={terms} onChange={(e) => setTerms(e.target.value)} />
                </td>
              </tr>
            </tbody>
          </table>

          {/* Line items */}
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#d9d9d9]">
                <th className="w-[12%] border-r border-black px-2 py-1 font-bold">Quantity</th>
                <th className="border-r border-black px-2 py-1 font-bold">Description</th>
                <th className="w-[14%] border-r border-black px-2 py-1 font-bold">Unit price (₱)</th>
                <th className="w-[14%] px-2 py-1 font-bold">Total (₱)</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => (
                <tr key={i} className="border-t border-black">
                  <td className="border-r border-black p-0 align-top">
                    <input
                      className={cellInput}
                      inputMode="decimal"
                      value={line.quantity}
                      onChange={(e) => updateLine(i, { quantity: e.target.value })}
                    />
                  </td>
                  <td className="border-r border-black p-0 align-top">
                    <input
                      className={cellInput}
                      value={line.description}
                      onChange={(e) => updateLine(i, { description: e.target.value })}
                    />
                  </td>
                  <td className="border-r border-black p-0 align-top">
                    <input
                      className={cellInput}
                      inputMode="decimal"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(i, { unitPrice: e.target.value })}
                    />
                  </td>
                  <td className="p-0 align-top pr-1 text-right tabular-nums">
                    <span className="inline-block px-1 py-0.5 text-sm">
                      {lineTotals[i] > 0 ? formatMoney(lineTotals[i]) : ""}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div className="grid min-h-[140px] grid-cols-1 border-t border-black md:grid-cols-2">
            <div className="flex flex-col border-black md:border-r md:border-b-0 border-b">
              <div className="bg-[#d9d9d9] px-2 py-1 font-bold">Comments:</div>
              <textarea
                className="min-h-[100px] flex-1 resize-none border-0 bg-transparent p-2 text-sm text-black outline-none"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                aria-label="Comments"
              />
            </div>
            <div className="flex flex-col justify-start p-2">
              <table className="ml-auto w-[min(100%,220px)] border-collapse text-sm">
                <tbody>
                  <tr>
                    <td className="py-1 pr-3 text-right font-bold">Subtotal</td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">{formatMoney(subtotal)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-3 text-right font-bold">Tax</td>
                    <td className="border border-black p-0 align-top">
                      <input
                        className={cn(cellInput, "text-right")}
                        placeholder="0.00"
                        value={tax}
                        onChange={(e) => setTax(e.target.value)}
                        aria-label="Tax amount"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-3 text-right font-bold">Shipping</td>
                    <td className="border border-black p-0 align-top">
                      <input
                        className={cn(cellInput, "text-right")}
                        placeholder="0.00"
                        value={shipping}
                        onChange={(e) => setShipping(e.target.value)}
                        aria-label="Shipping amount"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-3 text-right font-bold">Total</td>
                    <td className="border border-black px-2 py-1 text-right font-bold tabular-nums">
                      {formatMoney(grandTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LabeledField({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className: string;
}) {
  return (
    <div className="flex items-baseline gap-1 text-sm">
      <span className="shrink-0 text-black/80">{label}:</span>
      <input className={className} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </div>
  );
}
