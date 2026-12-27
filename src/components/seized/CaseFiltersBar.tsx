"use client";

import { ArrowDownWideNarrow, Search, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Picker } from "@/components/Picker";
import { DELIVERY_BRANCHES, AGENCY_OF } from "@/lib/deliveryBranches";
import { useI18n, type DictKey } from "@/lib/i18n";
import { ASSIGNEE_ME, ASSIGNEE_NONE, CASE_STATUSES, NO_FILTERS, SCENARIOS, type CaseFilters, type SeizedCase } from "@/lib/seized";
import { cn, fmt } from "@/lib/utils";

export type CaseSort = "urgent" | "newest";
type Key = Exclude<keyof CaseFilters, "q">;

export function CaseFiltersBar({
  filters,
  set,
  sort,
  onSort,
  cases,
  count,
  isMember,
  canTake,
  inputRef,
}: {
  filters: CaseFilters;
  set: (patch: Partial<CaseFilters>) => void;
  sort: CaseSort;
  onSort: (s: CaseSort) => void;
  cases: SeizedCase[];
  /** How many cases an option would show, with the other filters as they are. */
  count: (key: Key, value: string | null) => number;
  isMember: boolean;
  /** Members have cases of their own; admins only hand them out. */
  canTake: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const names = useMemo(() => [...new Set(cases.map((c) => c.assigneeName).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b)), [cases]);

  const assigneeLabel = (v: string) => (v === ASSIGNEE_ME ? t("sz_mine") : v === ASSIGNEE_NONE ? t("sz_free") : v);
  const n = (key: Key, v: string) => <span className="text-xs font-bold text-ink-2">{fmt(count(key, v), lang)}</span>;
  const option = (key: Key, value: string, label: string) => ({ value, label, trailing: n(key, value) });

  const dayLabel = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(y, m - 1, d));
  };
  // Status has its own row, so it isn't repeated here.
  const chips = [
    filters.stage && { key: "stage", label: t(`sz_stage_${filters.stage}`) },
    filters.agency && { key: "agency", label: filters.agency },
    filters.branch && { key: "branch", label: filters.branch },
    filters.scenario && { key: "scenario", label: t(`sz_scn_${filters.scenario}`) },
    filters.assignee && { key: "assignee", label: assigneeLabel(filters.assignee) },
    filters.team && { key: "team", label: t(`sz_team_${filters.team}`) },
    filters.from && { key: "from", label: `${t("sz_from")} ${dayLabel(filters.from)}` },
    filters.to && { key: "to", label: `${t("sz_to")} ${dayLabel(filters.to)}` },
  ].filter(Boolean) as { key: Key; label: string }[];
  const inPanel = chips.filter((c) => c.key !== "stage").length;
  const branches = filters.agency ? DELIVERY_BRANCHES[filters.agency] ?? [] : [...AGENCY_OF.keys()].sort((a, b) => a.localeCompare(b));

  const picker = (key: Key, label: DictKey, options: React.ComponentProps<typeof Picker>["options"], onChange?: (v: string | null) => void) => (
    <div>
      <span className="label">{t(label)}</span>
      <Picker
        value={filters[key]}
        onChange={onChange ?? ((v) => set({ [key]: v }))}
        options={options}
        noneLabel={t("sz_any")}
        ariaLabel={t(label)}
        size="sm"
      />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-72">
          <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-3" />
          <input
            ref={inputRef}
            type="search"
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
            onKeyDown={(e) => e.key === "Escape" && set({ q: "" })}
            placeholder={t("sz_search")}
            aria-label={t("search")}
            className="input h-12 !rounded-2xl pe-11 !ps-12 font-semibold [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.q && (
            <button onClick={() => set({ q: "" })} className="absolute end-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-ink-3 hover:bg-bg" aria-label={t("clearSearch")}>
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="case-filters"
          className={cn("btn h-12 !rounded-2xl ring-1", open || inPanel ? "bg-jt-50 text-jt-700 ring-jt/30" : "bg-surface text-ink-2 ring-line hover:text-ink")}
        >
          <SlidersHorizontal className="size-4" />
          {t("sz_filters")}
          {inPanel > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-jt text-xs text-white">{fmt(inPanel, lang)}</span>}
        </button>
        <div className="w-52 max-sm:flex-1">
          <Picker
            value={sort}
            onChange={(v) => v && onSort(v as CaseSort)}
            searchable={false}
            minWidth={200}
            ariaLabel={t("sz_sort")}
            className="h-12 !rounded-2xl"
            options={(["urgent", "newest"] as const).map((v) => ({
              value: v,
              label: t(`sz_sort_${v}`),
              leading: <ArrowDownWideNarrow className="size-4 text-ink-3" />,
            }))}
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div id="case-filters" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
              {picker("agency", "sz_agency", Object.keys(DELIVERY_BRANCHES).map((a) => option("agency", a, a)), (v) =>
                set({ agency: v, branch: v && filters.branch && AGENCY_OF.get(filters.branch) !== v ? null : filters.branch }),
              )}
              {picker("branch", "sz_branch", branches.map((b) => option("branch", b, b)))}
              {picker("scenario", "sz_scenario", SCENARIOS.map((s) => option("scenario", s, t(`sz_scn_${s}`))))}
              {picker("assignee", "sz_assignee", [...(canTake ? [ASSIGNEE_ME] : []), ASSIGNEE_NONE, ...names].map((v) => option("assignee", v, assigneeLabel(v))))}
              {isMember && picker("team", "sz_team", (["kaccount", "complaints", "unset"] as const).map((v) => option("team", v, t(`sz_team_${v}`))))}
              {(["from", "to"] as const).map((k) => (
                <div key={k}>
                  <label className="label" htmlFor={`case-${k}`}>
                    {t(`sz_${k}`)}
                  </label>
                  <input
                    id={`case-${k}`}
                    type="date"
                    className="input h-10 !py-1"
                    value={filters[k] ?? ""}
                    min={k === "to" ? filters.from ?? undefined : undefined}
                    max={k === "from" ? filters.to ?? undefined : undefined}
                    onChange={(e) => set({ [k]: e.target.value || null })}
                  />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label={t("status")}>
        {([null, ...CASE_STATUSES] as const).map((s) => {
          const on = filters.status === s;
          return (
            <button
              key={s ?? "all"}
              aria-pressed={on}
              onClick={() => set({ status: s })}
              className={cn("btn shrink-0 !rounded-full !py-1.5 text-sm", on ? "btn-primary" : "bg-surface text-ink-2 ring-1 ring-line hover:text-ink")}
            >
              {s ? t(`sz_st_${s}`) : t("filterAll")}
              <span className={cn("text-xs", on ? "text-white" : "text-ink-2")}>{fmt(count("status", s), lang)}</span>
            </button>
          );
        })}
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => set({ [c.key]: null })}
              className="inline-flex items-center gap-1.5 rounded-full bg-jt-50 py-1 pe-2 ps-3 text-sm font-bold text-jt-700 hover:bg-jt-100"
            >
              <bdi>{c.label}</bdi>
              <X className="size-3.5" aria-label={t("delete")} />
            </button>
          ))}
          <button onClick={() => set({ ...NO_FILTERS, q: filters.q })} className="btn btn-ghost !px-2 !py-1 text-sm">
            {t("sz_clear")}
          </button>
        </div>
      )}
    </div>
  );
}
