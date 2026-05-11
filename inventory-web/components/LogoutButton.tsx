"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, cn } from "@/components/ui";

export function LogoutButton({ compact }: { compact?: boolean }) {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/login");
  }

  return (
    <Button
      type="button"
      variant="secondary"
      title="Sign out"
      className={cn("text-xs", compact ? "size-9 shrink-0 p-0" : "w-full")}
      onClick={signOut}
    >
      {compact ? (
        <>
          <LogOut className="size-4" aria-hidden />
          <span className="sr-only">Sign out</span>
        </>
      ) : (
        "Sign out"
      )}
    </Button>
  );
}
