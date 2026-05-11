"use client";

import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import type { UserRole } from "@/types/database";
import { AppSidebar } from "@/components/AppSidebar";

export function MainAppShell({
  role,
  displayName,
  children,
}: {
  role: UserRole;
  displayName: string;
  children: React.ReactNode;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) setMobileNavOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  return (
    <div className="flex min-h-dvh w-full min-w-0 flex-col bg-background pb-[env(safe-area-inset-bottom,0px)] lg:flex-row">
      {mobileNavOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <AppSidebar
        role={role}
        displayName={displayName}
        mobileNavOpen={mobileNavOpen}
        onNavigate={() => setMobileNavOpen(false)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-w-0 items-start gap-2 border-b border-zinc-800 bg-zinc-950/80 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))] backdrop-blur sm:gap-3 sm:px-5 sm:py-4 md:px-6 lg:px-8">
          <button
            type="button"
            className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 active:bg-zinc-800 lg:hidden"
            aria-expanded={mobileNavOpen}
            aria-controls="app-sidebar-nav"
            aria-label="Open navigation menu"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-6" aria-hidden />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 sm:text-xs">
              Engineering operations
            </p>
            <h1 className="truncate text-base font-semibold text-white sm:text-lg">
              Material control tower
            </h1>
          </div>
        </header>
        <main className="min-h-0 min-w-0 flex-1 px-4 py-6 sm:px-5 sm:py-7 md:px-6 md:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
