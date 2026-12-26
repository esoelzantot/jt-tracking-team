"use client";

import { motion } from "framer-motion";
import { Building2, LayoutGrid, LogIn, LogOut, PackageX, Search, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasRole, type Role } from "@/lib/access";
import { firebaseEnabled } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Header() {
  const { t } = useI18n();
  const path = usePathname();
  const { authReady, user, role, repo } = useStore();
  const all: { href: string; label: string; icon: typeof Search; need: Role }[] = [
    { href: "/", label: t("navSearch"), icon: Search, need: "viewer" },
    { href: "/seized", label: t("navSeized"), icon: PackageX, need: "viewer" },
    { href: "/agents", label: t("navAgents"), icon: Users, need: "member" },
    { href: "/branches", label: t("navBranches"), icon: Building2, need: "member" },
    { href: "/dashboard", label: t("navDashboard"), icon: LayoutGrid, need: "admin" },
  ];
  const links = all.filter((l) => hasRole(role, l.need));
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      {!firebaseEnabled && (
        <div className="bg-jt-50 px-4 py-1.5 text-center text-xs font-bold text-jt-700">{t("demoMode")}</div>
      )}
      <header className="sticky top-0 z-40 bg-surface/90 shadow-[var(--shadow-bar)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/brand/logo-square.jpg" alt="J&T Express" width={40} height={40} className="size-10 rounded-xl object-cover" />
            <div className="hidden leading-tight sm:block">
              <div className="text-[15px] font-black">{t("appName")}</div>
              <div className="text-[11px] font-semibold text-ink-3">J&amp;T Express · Tracking Team</div>
            </div>
          </Link>

          <nav className="ms-auto hidden items-center gap-1 rounded-2xl bg-bg p-1 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-colors",
                  isActive(l.href) ? "text-white" : "text-ink-2 hover:text-ink",
                )}
              >
                {isActive(l.href) && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-jt shadow-sm shadow-ink/10" transition={{ type: "spring", damping: 28, stiffness: 380 }} />
                )}
                <l.icon className="relative size-4" />
                <span className="relative">{l.label}</span>
              </Link>
            ))}
          </nav>

          {authReady &&
            (user ? (
              <button onClick={() => repo.signOut()} className="btn btn-ghost ms-auto md:ms-0" title={user.email ?? undefined}>
                <LogOut className="size-4" />
                {t("logout")}
              </button>
            ) : (
              <Link href="/login" className="btn btn-soft ms-auto md:ms-0">
                <LogIn className="size-4" />
                {t("login")}
              </Link>
            ))}
        </div>
      </header>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-3 bottom-3 z-40 grid auto-cols-fr grid-flow-col rounded-2xl border border-line bg-surface/95 p-1 shadow-[var(--shadow-bar)] backdrop-blur md:hidden">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "flex flex-col items-center gap-0.5 whitespace-nowrap rounded-xl py-2 text-[11px] font-bold",
              isActive(l.href) ? "bg-jt text-white" : "text-ink-2",
            )}
          >
            <l.icon className="size-5" />
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
