"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Input, Label, Textarea } from "@/components/ui";

type Material = { id: string; sku: string; name: string; unit: string };
type Project = { id: string; name: string; code: string | null };

type Line = { material_id: string; quantity: string };

export function RequestComposer({
  materials,
  projects,
  userId,
}: {
  materials: Material[];
  projects: Project[];
  userId: string;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [lines, setLines] = useState<Line[]>([{ material_id: "", quantity: "1" }]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addLine() {
    setLines((prev) => [...prev, { material_id: "", quantity: "1" }]);
  }

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      if (!title.trim()) throw new Error("Add a short title for this request.");
      const cleaned = lines
        .map((l) => ({
          material_id: l.material_id,
          quantity: Number(l.quantity),
        }))
        .filter((l) => l.material_id && Number.isFinite(l.quantity) && l.quantity > 0);
      if (!cleaned.length) throw new Error("Add at least one material line.");

      const { data: req, error: reqErr } = await supabase
        .from("material_requests")
        .insert({
          title: title.trim(),
          project_id: projectId || null,
          requested_by: userId,
          requester_notes: notes.trim() || null,
        })
        .select("id")
        .single();

      if (reqErr || !req) throw reqErr ?? new Error("Could not create request");

      const { error: lineErr } = await supabase.from("material_request_items").insert(
        cleaned.map((c) => ({
          request_id: req.id,
          material_id: c.material_id,
          quantity: c.quantity,
        }))
      );
      if (lineErr) throw lineErr;

      router.push(`/requests/${req.id}`);
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="space-y-4">
        <div>
          <Label htmlFor="title">Request title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. HV switchgear build — week 24"
          />
        </div>
        <div>
          <Label htmlFor="project">Project</Label>
          <select
            id="project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500/40"
          >
            <option value="">Optional</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {(p.code ? `${p.code} · ` : "") + p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Lines</Label>
          <div className="space-y-3">
            {lines.map((line, idx) => (
              <div key={idx} className="flex flex-wrap gap-2 md:flex-nowrap">
                <select
                  value={line.material_id}
                  onChange={(e) => updateLine(idx, { material_id: e.target.value })}
                  className="min-w-[200px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="">Material…</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.sku} — {m.name}
                    </option>
                  ))}
                </select>
                <Input
                  className="w-28"
                  type="number"
                  min={0.0001}
                  step="any"
                  value={line.quantity}
                  onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                />
              </div>
            ))}
          </div>
          <Button type="button" variant="ghost" className="mt-2 px-0 text-xs" onClick={addLine}>
            + Add line
          </Button>
        </div>
        <div>
          <Label htmlFor="notes">Context for approvers</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Job number, required-by date, substitution preferences…"
          />
        </div>
        {error && (
          <p className="rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-2 text-sm text-red-100">
            {error}
          </p>
        )}
        <Button type="button" className="w-full" disabled={loading} onClick={submit}>
          {loading ? "Submitting…" : "Submit for approval"}
        </Button>
      </div>
    </Card>
  );
}
