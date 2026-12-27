"use client";

import { Building2, FileSpreadsheet, LayoutGrid, KeyRound, Users, UserSquare2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AgentsManager } from "@/components/dashboard/AgentsManager";
import { BranchesManager } from "@/components/dashboard/BranchesManager";
import { ClientsManager } from "@/components/dashboard/ClientsManager";
import { MembersManager } from "@/components/dashboard/MembersManager";
import { Gate } from "@/components/Gate";
import { ImportSkeleton } from "@/components/loading/PageSkeleton";
import dynamic from "next/dynamic";

// xlsx is heavy — only load it when the Import tab opens.
const ImportPanel = dynamic(() => import("@/components/dashboard/ImportPanel").then((m) => m.ImportPanel), {
  loading: () => <ImportSkeleton />,
});
import { Overview } from "@/components/dashboard/Overview";
import { Toast } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = ["overview", "clients", "agents", "branches", "members", "import"] as const;
type Tab = (typeof TABS)[number];

export default function DashboardPage() {
  return (
    <Gate need="admin">
      <Dashboard />
    </Gate>
  );
}

function Dashboard() {
  const { t } = useI18n();
  const store = useStore();
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<string | undefined>();
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((m: string) => setToast(m), []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const initial = p.get("tab") as Tab | null;
    if (initial && TABS.includes(initial)) setTab(initial);
  }, []);

  // Search without signing in reads a separate public copy: create it the first time an admin opens the dashboard.
  const { repo } = store;
  useEffect(() => {
    (async () => {
      if (await repo.publicOutOfDate()) await repo.syncPublic();
    })().catch((e) => notify(`${t("publicSyncFailed")}: ${(e as Error).message}`));
  }, [repo, notify, t]);

  const go = (next: string, f?: string) => {
    setFilter(f);
    setTab(next as Tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: "overview", label: t("overview"), icon: LayoutGrid },
    { id: "clients", label: t("clients"), icon: UserSquare2 },
    { id: "agents", label: t("agents"), icon: Users },
    { id: "branches", label: t("branches"), icon: Building2 },
    { id: "members", label: t("members"), icon: KeyRound },
    { id: "import", label: t("import"), icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{t("navDashboard")}</h1>
          <p className="text-sm text-ink-3" dir="ltr">
            {store.user?.email}
          </p>
        </div>
      </div>

      <div className="scroll-thin -mx-4 overflow-x-auto px-4">
        <div className="inline-flex gap-1 rounded-2xl bg-surface p-1 ring-1 ring-line">
          {tabs.map((x) => (
            <button
              key={x.id}
              onClick={() => go(x.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition",
                tab === x.id ? "bg-jt text-white shadow-md shadow-ink/10" : "text-ink-2 hover:bg-bg",
              )}
            >
              <x.icon className="size-4" />
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {store.error && <div className="rounded-2xl bg-jt-50 p-3 text-sm font-bold text-jt-700">{store.error}</div>}

      {tab === "overview" && <Overview go={go} />}
      {tab === "clients" && <ClientsManager key={filter ?? "all"} notify={notify} initialFilter={filter === "unassigned" ? "unassigned" : undefined} />}
      {tab === "agents" && <AgentsManager notify={notify} />}
      {tab === "branches" && <BranchesManager notify={notify} />}
      {tab === "members" && <MembersManager notify={notify} />}
      {tab === "import" && <ImportPanel notify={notify} />}

      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
