"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, cn, Input, Label } from "@/components/ui";
import type { UserRole } from "@/types/database";
import { roleLabels } from "@/lib/roles";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => searchParams.get("next") ?? "/dashboard", [searchParams]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState<UserRole>("engineer");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const supabase = createClient();

    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, role: signupRole },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        setMessage("Check your email to confirm, or sign in if confirmations are disabled.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full min-w-0 flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,_#0e7490_0%,_transparent_55%),radial-gradient(ellipse_at_bottom,_#27272a_0%,_#09090b_60%)] px-4 py-10 sm:py-16">
      <div className="mb-10 max-w-lg text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
          Stop losing materials to spreadsheet chaos
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400 md:text-base">
          ForgeStock gives engineering teams live inventory visibility, disciplined stock movements,
          and an approval path for material requests—so projects stay on schedule.
        </p>
      </div>
      <Card className="w-full max-w-md border-zinc-800/80 p-6">
        <div className="mb-6 flex gap-2 rounded-xl bg-zinc-950 p-1 ring-1 ring-zinc-800">
          <button
            type="button"
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === "signin"
                ? "bg-zinc-800 text-white shadow"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
            onClick={() => setMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === "signup"
                ? "bg-zinc-800 text-white shadow"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
            onClick={() => setMode("signup")}
          >
            Create account
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "signup" && (
            <>
              <div>
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required={mode === "signup"}
                />
              </div>
              <div>
                <Label htmlFor="signupRole">Your role</Label>
                <select
                  id="signupRole"
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value as UserRole)}
                  className={cn(
                    "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100",
                    "focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500/40"
                  )}
                >
                  <option value="engineer">{roleLabels.engineer}</option>
                  <option value="warehouse_staff">{roleLabels.warehouse_staff}</option>
                  <option value="admin">{roleLabels.admin}</option>
                </select>
                <p className="mt-1.5 text-xs text-zinc-500">
                  Admin is only applied for the <span className="text-zinc-400">first</span> account on this
                  project; later signups keep Engineer or Warehouse even if Admin is selected.
                </p>
              </div>
            </>
          )}
          <div>
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={6}
            />
          </div>
          {message && (
            <p className="rounded-lg border border-cyan-900/60 bg-cyan-950/40 px-3 py-2 text-sm text-cyan-100">
              {message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-zinc-500">
          Already have users? Choose Engineer or Warehouse, or ask an admin to change your role on Team.
        </p>
        <p className="mt-4 text-center text-xs text-zinc-600">
          <Link href="https://supabase.com/dashboard" className="text-cyan-400 hover:underline">
            Supabase project settings
          </Link>{" "}
          → Auth → URL configuration should include this site URL for redirects.
        </p>
      </Card>
    </div>
  );
}
