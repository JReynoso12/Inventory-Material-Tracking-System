"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Package,
  Users,
} from "lucide-react";
import type { UserRole } from "@/types/database";
import { roleLabels } from "@/lib/roles";
import { cn } from "@/components/ui";
import { LogoutButton } from "@/components/LogoutButton";

const STORAGE_KEY = "forgestock-sidebar-collapsed";

type NavItem = {
  href: string;
  label: string;
  roles?: UserRole[];
  Icon: typeof LayoutDashboard;
};

const nav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/materials", label: "Materials", Icon: Package },
  { href: "/stock/in", label: "Stock In", roles: ["admin", "warehouse_staff"], Icon: ArrowDownToLine },
  { href: "/stock/out", label: "Stock Out", roles: ["admin", "warehouse_staff"], Icon: ArrowUpFromLine },
  { href: "/requests", label: "Requests", Icon: ClipboardList },
  { href: "/transactions", label: "Transactions", Icon: ArrowLeftRight },
  { href: "/reports", label: "Reports", Icon: BarChart3 },
  { href: "/admin/users", label: "Team", roles: ["admin"], Icon: Users },
  { href: "/admin/purchase-order", label: "Purchase order", roles: ["admin"], Icon: FileText },
];

const LG = "(min-width: 1024px)";

export function AppSidebar({
  role,
  displayName,
  mobileNavOpen = false,
  onNavigate,
}: {
  role: UserRole;
  displayName: string;
  /** When false, off-canvas sidebar is hidden (mobile / tablet only). */
  mobileNavOpen?: boolean;
  /** Close mobile drawer after a nav link is activated. */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY) === "1") {
        setCollapsed(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(LG);
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const effectiveCollapsed = collapsed && isDesktop;

  function toggle() {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const items = nav.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(role);
  });

  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <aside
      id="app-sidebar-nav"
      className={cn(
        "flex shrink-0 flex-col border-r border-[var(--card-border)] bg-zinc-950/95 backdrop-blur-sm",
        "fixed inset-y-0 left-0 z-50 h-dvh max-lg:pt-[env(safe-area-inset-top,0px)] max-lg:pb-[env(safe-area-inset-bottom,0px)] shadow-2xl transition-[transform,width] duration-200 ease-out",
        "max-lg:w-64 lg:relative lg:inset-auto lg:z-auto lg:h-auto lg:max-w-none lg:py-0 lg:shadow-none",
        effectiveCollapsed ? "w-[4.5rem] lg:w-[4.5rem]" : "w-64",
        mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      <div
        className={cn(
          "flex border-b border-[var(--card-border)]",
          effectiveCollapsed
            ? "flex-col items-center gap-2 py-3"
            : "flex-row items-center justify-between gap-2 p-4"
        )}
      >
        {!effectiveCollapsed ? (
          <Link href="/dashboard" className="min-w-0 flex-1" onClick={() => onNavigate?.()}>
            <p className="text-lg font-semibold tracking-tight text-white">ForgeStock</p>
            <p className="text-xs text-[var(--muted-foreground)]">Inventory & materials</p>
          </Link>
        ) : (
          <Link
            href="/dashboard"
            className="order-2 flex size-9 items-center justify-center rounded-lg bg-cyan-500/15 text-sm font-bold text-cyan-200 ring-1 ring-cyan-500/25"
            title="ForgeStock — Dashboard"
            onClick={() => onNavigate?.()}
          >
            F
          </Link>
        )}
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "hidden shrink-0 rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] lg:inline-flex",
            effectiveCollapsed && "order-1"
          )}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="size-5" aria-hidden /> : <ChevronLeft className="size-5" aria-hidden />}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2" aria-label="Main">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={effectiveCollapsed ? item.label : undefined}
              onClick={() => onNavigate?.()}
              className={cn(
                "flex items-center gap-3 rounded-xl text-sm font-medium transition",
                effectiveCollapsed ? "justify-center px-2 py-2.5" : "px-3 py-2",
                active
                  ? "bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-500/30"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              )}
            >
              <Icon className="size-5 shrink-0 opacity-90" aria-hidden />
              {!effectiveCollapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div
        className={cn(
          "border-t border-[var(--card-border)]",
          effectiveCollapsed ? "flex flex-col items-center gap-2 p-2" : "p-4"
        )}
      >
        {!effectiveCollapsed ? (
          <>
            <p className="truncate text-sm font-medium text-zinc-200">{displayName}</p>
            <p className="text-xs text-[var(--muted-foreground)]">{roleLabels[role]}</p>
            <div className="mt-3">
              <LogoutButton />
            </div>
          </>
        ) : (
          <>
            <div
              className="flex size-9 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-200"
              title={displayName}
            >
              {initial}
            </div>
            <LogoutButton compact />
          </>
        )}
      </div>
    </aside>
  );
}
