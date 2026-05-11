import { formatMoney } from "@/lib/format-money";

export type PurchaseOrderEmailState = {
  companyName: string;
  companyAddress: string;
  companyCity: string;
  companyPhone: string;
  vendorName: string;
  vendorCompany: string;
  vendorAddress: string;
  vendorCity: string;
  vendorPhone: string;
  shipName: string;
  shipCompany: string;
  shipAddress: string;
  shipCity: string;
  shipPhone: string;
  poDate: string;
  requisitionedBy: string;
  fobPoint: string;
  terms: string;
  lines: { quantity: string; description: string; unitPrice: string; lineTotal: number }[];
  comments: string;
  subtotal: number;
  taxAmount: number;
  shipAmount: number;
  grandTotal: number;
};

const MAX_BODY_CHARS = 9000;

function nonEmpty(s: string) {
  return s.trim().length > 0;
}

export function buildPurchaseOrderEmailBody(s: PurchaseOrderEmailState): string {
  const lines = [
    "PURCHASE ORDER",
    "",
    "FROM",
    s.companyName,
    s.companyAddress,
    s.companyCity,
    s.companyPhone,
    "",
    "TO (VENDOR)",
    [s.vendorName, s.vendorCompany, s.vendorAddress, s.vendorCity, s.vendorPhone].filter(nonEmpty).join("\n") || "—",
    "",
    "SHIP TO",
    [s.shipName, s.shipCompany, s.shipAddress, s.shipCity, s.shipPhone].filter(nonEmpty).join("\n") || "—",
    "",
    `Date: ${s.poDate}`,
    `Requisitioned by: ${s.requisitionedBy || "—"}`,
    `F.O.B.: ${s.fobPoint || "—"}`,
    `Terms: ${s.terms || "—"}`,
    "",
    "LINE ITEMS",
    "Qty | Description | Unit | Line total",
    ...s.lines
      .filter((l) => nonEmpty(l.quantity) || nonEmpty(l.description) || nonEmpty(l.unitPrice))
      .map(
        (l) =>
          `${l.quantity || "—"} | ${(l.description || "—").replace(/\|/g, "/")} | ${l.unitPrice || "—"} | ${l.lineTotal > 0 ? formatMoney(l.lineTotal) : "—"}`
      ),
    "",
    `Subtotal: ${formatMoney(s.subtotal)}`,
    `Tax: ${formatMoney(s.taxAmount)}`,
    `Shipping: ${formatMoney(s.shipAmount)}`,
    `TOTAL: ${formatMoney(s.grandTotal)}`,
    "",
    "COMMENTS",
    s.comments.trim() || "—",
  ];

  let body = lines.join("\n");
  if (body.length > MAX_BODY_CHARS) {
    body =
      body.slice(0, MAX_BODY_CHARS - 80) +
      "\n\n[Truncated—use Print slip for the full layout, or send a PDF separately.]";
  }
  return body;
}

/**
 * Opens Gmail’s web compose UI (not the system default / Outlook).
 * `clientEmail` may be empty—the user can fill To in Gmail.
 */
export function buildPurchaseOrderGmailComposeUrl(clientEmail: string, s: PurchaseOrderEmailState): string {
  const subject = `Purchase Order — ${s.companyName.trim() || "Order"} — ${s.poDate}`;
  const body = buildPurchaseOrderEmailBody(s);
  const to = clientEmail.trim();
  const params = new URLSearchParams();
  params.set("view", "cm");
  params.set("fs", "1");
  params.set("tf", "1");
  if (to) params.set("to", to);
  params.set("su", subject);
  params.set("body", body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}
