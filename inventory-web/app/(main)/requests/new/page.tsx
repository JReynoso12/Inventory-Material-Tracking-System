import { createClient } from "@/lib/supabase/server";
import { RequestComposer } from "@/components/RequestComposer";

export default async function NewRequestPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: materials }, { data: projects }] = await Promise.all([
    supabase.from("materials").select("id, sku, name, unit").order("name"),
    supabase.from("projects").select("id, name, code").order("name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">New material request</h2>
        <p className="text-sm text-zinc-400">
          Describe what you need and tie it to a project. Approvers see the full line list and stock impact.
        </p>
      </div>
      <RequestComposer
        materials={materials ?? []}
        projects={projects ?? []}
        userId={user!.id}
      />
    </div>
  );
}
