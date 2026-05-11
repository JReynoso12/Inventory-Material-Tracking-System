"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui";

export function MaterialQrButton({ sku, name }: { sku: string; name: string }) {
  const [open, setOpen] = useState(false);
  const url =
    typeof window !== "undefined"
      ? `${window.location.origin}/materials?highlight=${encodeURIComponent(sku)}`
      : sku;

  return (
    <>
      <Button type="button" variant="ghost" className="text-xs" onClick={() => setOpen(true)}>
        QR
      </Button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Material QR code"
        >
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <p className="text-sm font-semibold text-white">{name}</p>
            <p className="mt-1 font-mono text-xs text-cyan-300">{sku}</p>
            <div className="mt-6 flex justify-center rounded-xl bg-white p-4">
              <QRCodeSVG value={url} size={180} level="M" includeMargin />
            </div>
            <p className="mt-4 text-center text-xs text-zinc-500">
              Scan to open the catalog filtered to this SKU (premium floor tracking).
            </p>
            <Button type="button" variant="secondary" className="mt-6 w-full" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
