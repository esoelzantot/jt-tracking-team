"use client";

import { PackagePlus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AssignPicker, type Candidate } from "@/components/seized/AssignPicker";
import { CaseFiltersBar, type CaseSort } from "@/components/seized/CaseFiltersBar";
import { CasePanel } from "@/components/seized/CasePanel";
import { CaseTicket } from "@/components/seized/CaseTicket";
import { Pagination } from "@/components/seized/Pagination";
import { RegisterForm } from "@/components/seized/RegisterForm";
import { Road } from "@/components/seized/Road";
import { EmptyState, Toast } from "@/components/ui";
import { hasRole } from "@/lib/access";
import { useI18n } from "@/lib/i18n";
import { byUrgency, caseMatcher, isClosed, NO_FILTERS, slaOf, type Assignee, type CaseFilters, type SeizedCase } from "@/lib/seized";
import { getSeizedRepo } from "@/lib/seizedRepo";
import { useStore } from "@/lib/store";
import type { Member } from "@/lib/types";
import { fmt } from "@/lib/utils";

const PER_PAGE = 10;
const FILTER_KEYS = Object.keys(NO_FILTERS) as (keyof CaseFilters)[];

export default function SeizedPage() {
  const { t, lang } = useI18n();
  const { role, user, authReady, clients, repo: appRepo } = useStore();
  const repo = useMemo(() => getSeizedRepo(), []);
  const isMember = hasRole(role, "member");

  const [cases, setCases] = useState<SeizedCase[] | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<CaseFilters>(NO_FILTERS);
  const [chosenSort, setSort] = useState<CaseSort | null>(null);
  // The team works by urgency; a branch wants to see what it has just registered.
  const sort = chosenSort ?? (isMember ? "urgent" : "newest");
  const [wantedPage, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Wait for the role: it decides which copy to read.
  useEffect(() => {
    if (!authReady) return;
    setCases(null);
    setFailed(false);
    return repo.subscribe(role, setCases, () => setFailed(true));
  }, [repo, role, authReady]);

  // Only admins hand out cases, and only they may list the members.
  useEffect(() => {
    if (role !== "admin") return;
    return appRepo.subscribeMembers(setMembers, () => setToast(t("sz_members_failed")));
  }, [appRepo, role, t]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Filters live in the address, so a filtered list can be sent to someone.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setPage(Math.max(1, Math.floor(Number(p.get("page"))) || 1));
    setFilters({ ...NO_FILTERS, ...Object.fromEntries(FILTER_KEYS.filter((k) => p.get(k)).map((k) => [k, p.get(k)])) });
  }, []);
  const set = useCallback((patch: Partial<CaseFilters>) => {
    setPage(1);
    setFilters((f) => ({ ...f, ...patch }));
  }, []);
  const restored = useRef(false);
  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      return;
    }
    const url = new URL(window.location.href);
    for (const k of FILTER_KEYS) {
      if (filters[k]) url.searchParams.set(k, filters[k]);
      else url.searchParams.delete(k);
    }
    if (wantedPage > 1) url.searchParams.set("page", String(wantedPage));
    else url.searchParams.delete("page");
    window.history.replaceState(null, "", url);
  }, [filters, wantedPage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const shipperByCode = useMemo(() => new Map(clients.map((c) => [c.code, c.name])), [clients]);
  const shipperName = useCallback((account: string | null) => (account ? shipperByCode.get(account) : undefined), [shipperByCode]);
  const ctx = useMemo(() => ({ uid: user?.uid ?? null, now, shipperName }), [user, now, shipperName]);

  const all = useMemo(() => cases ?? [], [cases]);
  const list = useMemo(
    () => all.filter(caseMatcher(filters, ctx)).sort(sort === "urgent" ? byUrgency : (a, b) => b.submittedAt - a.submittedAt),
    [all, filters, ctx, sort],
  );
  // The list can get shorter while someone is on its last page.
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(wantedPage, pages);
  const start = (page - 1) * PER_PAGE;
  const goTo = (n: number) => {
    setPage(n);
    listRef.current?.focus({ preventScroll: true });
    listRef.current?.scrollIntoView({ block: "start" });
  };
  const candidates = useMemo<Candidate[] | null>(() => {
    if (!members) return null;
    const load = new Map<string, number>();
    for (const c of all) if (c.assigneeId && !isClosed(c.status)) load.set(c.assigneeId, (load.get(c.assigneeId) ?? 0) + 1);
    return members.filter((m) => m.active && m.id !== user?.uid).map((m) => ({ uid: m.id, name: m.name, openCases: load.get(m.id) ?? 0 }));
  }, [members, all, user]);
  const parcels = useMemo(
    () => all.filter(caseMatcher(filters, ctx, "stage")).map((c) => ({ c, ...slaOf(c, now) })),
    [all, filters, ctx, now],
  );
  // Counting an option means testing every case, so do it only once per set of filters.
  const count = useMemo(() => {
    const cache = new Map<string, number>();
    return (key: Exclude<keyof CaseFilters, "q">, value: string | null) => {
      const id = `${key}:${value}`;
      if (!cache.has(id)) cache.set(id, all.filter(caseMatcher({ ...filters, [key]: value }, ctx)).length);
      return cache.get(id)!;
    };
  }, [all, filters, ctx]);

  const act = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      setToast(done);
      return true;
    } catch (e) {
      setToast(t((e as { code?: string }).code === "permission-denied" ? "sz_changed" : "sz_save_failed"));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const take = (c: SeizedCase) => act(() => repo.assign(c, { uid: user!.uid, name: user!.name ?? "" }), t("sz_taken"));
  const assign = (c: SeizedCase, to: Assignee) => act(() => repo.assign(c, to), `${t("sz_assigned")} ${to.name}`);
  const isMine = (c: SeizedCase) => !!user && c.assigneeId === user.uid;
  const open = all.find((c) => c.id === openId);

  return (
    <div className="space-y-6">
      <section className="surface-glow rounded-[2rem] px-5 pb-5 pt-8 shadow-[var(--shadow-lift)] sm:px-8 sm:pb-8 sm:pt-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 md:mb-12">
          <div className="max-w-2xl">
            <h1 className="text-balance text-3xl font-black leading-tight sm:text-5xl">{t("sz_title")}</h1>
            <p className="mt-2 font-medium text-white/90">{t("sz_sub")}</p>
          </div>
          <button onClick={() => setRegistering(true)} className="btn bg-white !px-5 !py-3 !text-base text-jt-700 shadow-xl hover:bg-jt-50 focus-visible:ring-4 focus-visible:ring-white/50">
            <PackagePlus className="size-5" />
            {t("sz_register")}
          </button>
        </div>
        <Road parcels={parcels} stage={filters.stage} onStage={(stage) => set({ stage })} />
      </section>

      {failed ? (
        <EmptyState title={t("sz_load_failed")} body={t("sz_load_failed_body")} />
      ) : !cases ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-28 animate-pulse" />
          ))}
        </div>
      ) : !all.length ? (
        <EmptyState
          title={t("sz_empty")}
          body={t("sz_empty_body")}
          action={
            <button onClick={() => setRegistering(true)} className="btn btn-primary mt-2">
              {t("sz_register")}
            </button>
          }
        />
      ) : (
        <>
          <CaseFiltersBar filters={filters} set={set} sort={sort} onSort={setSort} cases={all} count={count} isMember={isMember} canTake={role === "member"} inputRef={inputRef} />
          {list.length ? (
            <div ref={listRef} tabIndex={-1} className="scroll-mt-20 space-y-4 outline-none">
              <p className="text-sm font-bold text-ink-2" aria-live="polite">
                {pages > 1 && `${t("sz_showing")} ${fmt(start + 1, lang)} - ${fmt(Math.min(start + PER_PAGE, list.length), lang)} ${t("sz_of")} `}
                {fmt(list.length, lang)} {t("sz_cases")}
              </p>
              <ul className="grid gap-3 lg:grid-cols-2">
                {list.slice(start, start + PER_PAGE).map((c) => (
                  <CaseTicket
                    key={c.id}
                    c={c}
                    sla={slaOf(c, now)}
                    shipper={shipperName(c.shipperAccount) ?? c.shipperName ?? undefined}
                    mine={isMine(c)}
                    busy={busy}
                    onOpen={() => setOpenId(c.id)}
                    onTake={role === "member" && !c.assigneeName ? () => take(c) : undefined}
                    assign={
                      role === "admin" && !c.assigneeName ? (
                        <AssignPicker candidates={candidates} assigneeName={null} onAssign={(to) => assign(c, to)} busy={busy} size="sm" className="w-full" />
                      ) : undefined
                    }
                  />
                ))}
              </ul>
              <Pagination page={page} pages={pages} onPage={goTo} />
            </div>
          ) : (
            <EmptyState
              title={t("sz_none")}
              body={t("sz_none_body")}
              action={
                <button onClick={() => set(NO_FILTERS)} className="btn btn-soft mt-2">
                  {t("sz_clear")}
                </button>
              }
            />
          )}
        </>
      )}

      <RegisterForm
        open={registering}
        onClose={() => setRegistering(false)}
        cases={all}
        shipperName={shipperName}
        onOpenCase={(id) => {
          setRegistering(false);
          setOpenId(id);
        }}
        onDone={(waybill) => {
          setRegistering(false);
          set({ ...NO_FILTERS, q: waybill });
          setToast(t("sz_registered"));
        }}
      />
      {open && (
        <CasePanel
          // Taking or losing the case starts the form again from what is saved.
          key={`${open.id}:${open.assigneeId ?? ""}`}
          c={open}
          sla={slaOf(open, now)}
          shipper={shipperName(open.shipperAccount) ?? open.shipperName ?? undefined}
          access={role}
          mine={isMine(open)}
          candidates={candidates}
          busy={busy}
          onClose={() => setOpenId(null)}
          actions={{
            take: () => take(open),
            assign: (to) => assign(open, to),
            release: () => act(() => repo.assign(open, null), t("sz_given_up")),
            save: (w) => act(() => repo.save(open, w), t("saved")),
            remove: () => act(() => repo.remove(open.id), t("saved")),
          }}
        />
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
