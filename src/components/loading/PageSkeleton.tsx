"use client";

import { FileSpreadsheet } from "lucide-react";
import { useEffect, useState } from "react";
import { Rabbit } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Bone, FillingBar, LoadingArea, PersonBone, RollingNumber } from "./bones";

const times = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Different widths, so a list of names doesn't look like a grid of equal boxes. */
const NAME = ["68%", "52%", "78%", "60%", "46%", "72%"];
const nameWidth = (i: number) => ({ width: NAME[i % NAME.length] });

/** The loading screen of a page, in the shape of that page. */
export function PageSkeleton({ path }: { path: string }) {
  if (path.startsWith("/agents/")) return <AgentSkeleton />;
  if (path.startsWith("/agents")) return <AgentsSkeleton />;
  if (path.startsWith("/branches")) return <BranchesSkeleton />;
  if (path.startsWith("/dashboard")) return <DashboardSkeleton />;
  return <LoginSkeleton />;
}

function PageTop({ title, tools }: { title: string; tools: string }) {
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-3xl font-black">{title}</p>
          <Bone className="my-1 h-3 w-28" />
        </div>
        <Bone className={cn("h-11 rounded-[0.85rem] border border-line bg-surface", tools)} />
      </div>
      <div className="flex gap-2 overflow-hidden pb-1">
        {["w-16", "w-24", "w-20", "w-28", "w-20"].map((w, i) => (
          <Bone key={i} className={cn("h-8 shrink-0 rounded-full", w, i ? "bg-surface ring-1 ring-line" : "bg-jt")} />
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- /agents
function AgentsSkeleton() {
  const { t } = useI18n();
  return (
    <LoadingArea label="loadAgents" className="space-y-5">
      <PageTop title={t("agents")} tools="sm:w-72" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {times(8).map((i) => (
          <div key={i} className={cn("overflow-hidden rounded-[1.75rem] bg-surface shadow-[var(--shadow-card)] ring-1 ring-line", i > 3 && "max-sm:hidden")}>
            <div className="surface-glow h-24 overflow-hidden">
              <span className="absolute -end-10 -top-12 size-36 rounded-full border-[14px] border-white/10" />
              <span className="absolute -end-2 top-10 size-16 rounded-full border-[6px] border-white/10" />
              <Bone className="absolute end-3 top-3 h-5 w-16 rounded-full bg-white/30" />
            </div>
            <div className="relative px-5">
              <div className="-mt-11 flex items-end justify-between">
                <PersonBone size={92} className="load-pop border-4 border-surface shadow-lg" />
                <Bone className="mb-1 size-10 rounded-full bg-jt-50" />
              </div>
              <Bone className="mt-4 h-5" style={nameWidth(i)} />
              <Bone className="mt-2 h-3 w-24" />
              <div className="mt-4 grid h-[4.25rem] grid-cols-2 items-center rounded-2xl bg-bg text-2xl font-black text-ink-3/80">
                <span className="flex justify-center border-e border-line">
                  <RollingNumber digits={2} />
                </span>
                <span className="flex justify-center">
                  <RollingNumber digits={1} />
                </span>
              </div>
              <div className="mt-3 flex h-6 gap-1.5">
                <Bone className="h-5 w-20 bg-jt-50" />
                <Bone className="h-5 w-16 bg-jt-50" />
              </div>
            </div>
            <div className="mt-4 flex h-[2.9rem] items-center gap-2 border-t border-line px-5">
              <PersonBone size={22} />
              <Bone className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    </LoadingArea>
  );
}

// ---------------------------------------------------------------- /agents/[id]
export function AgentSkeleton() {
  return (
    <LoadingArea label="loadAgent" className="space-y-6">
      <Bone className="h-9 w-24" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_1fr]">
        {/* the badge, being printed */}
        <div className="card overflow-hidden !rounded-[1.75rem]">
          <div className="surface-glow h-28">
            <span className="absolute left-1/2 top-3 h-2 w-14 -translate-x-1/2 rounded-full bg-white/40" />
            <Bone className="absolute start-4 top-4 size-9 rounded-lg bg-white/30" />
            <Bone className="absolute end-4 top-5 h-5 w-20 rounded-full bg-white/25" />
          </div>
          <div className="relative -mt-16 flex flex-col items-center px-5 pb-5">
            <PersonBone size={136} className="border-[6px] border-surface shadow-xl" />
            <Bone className="mt-4 h-6 w-44" />
            <Bone className="mt-3 h-7 w-28 rounded-lg" />
            <Bone className="mt-3 h-5 w-20 rounded-full" />
            <div className="mt-5 w-full border-t border-dashed border-line pt-4">
              <span className="load-print barcode block h-8" />
              <Bone className="mx-auto mt-2 h-2 w-32" />
            </div>
          </div>
        </div>

        <div className="surface-glow flex min-h-[26rem] flex-col justify-between rounded-[1.75rem] p-6 shadow-[var(--shadow-lift)] sm:p-8">
          <div>
            <Bone className="h-6 w-32 rounded-full bg-white/20" />
            <Bone className="mt-3 h-3.5 w-56 bg-white/20" />
            <HeroCounters className="mt-6" digits={[2, 2, 1]} />
          </div>
          <div className="mt-5 rounded-2xl bg-surface p-4">
            <Bone className="h-7 w-40 rounded-lg" />
            <div className="mt-3 grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
              {times(3).map((i) =>
                i === 1 ? (
                  <Bone key={i} className="mx-auto size-9 rounded-full bg-jt-100" />
                ) : (
                  <div key={i} className="flex items-center gap-2.5 rounded-xl bg-bg p-2.5">
                    <PersonBone size={42} />
                    <Bone className="h-4 w-28" />
                  </div>
                ),
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[300px_1fr]">
        <div className="card space-y-4 p-4">
          {times(5).map((i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <Bone className="h-4" style={nameWidth(i)} />
              <Bone className="h-5 w-8 rounded-full" />
            </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {times(6).map((i) => (
            <PersonRow key={i} i={i} className="rounded-2xl border border-line bg-surface p-3.5" />
          ))}
        </div>
      </div>
    </LoadingArea>
  );
}

function PersonRow({ i, className }: { i: number; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Bone className="size-12 shrink-0 rounded-2xl bg-jt-100" />
      <div className="min-w-0 flex-1 space-y-2">
        <Bone className="h-4" style={nameWidth(i)} />
        <Bone className="h-3 w-24" />
      </div>
    </div>
  );
}

/** The row of big numbers on a red panel. */
export function HeroCounters({ digits, className }: { digits: [number, number, number]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[1fr_auto_1fr_auto_1fr] rounded-2xl bg-white/10 py-5 ring-1 ring-white/15", className)}>
      {digits.flatMap((n, i) => [
        ...(i ? [<div key={`d${i}`} className="divider-glow" />] : []),
        <div key={i} className="flex flex-col items-center">
          <RollingNumber digits={n} className="text-3xl font-black text-white/70 sm:text-5xl" />
          <Bone className="mb-0.5 mt-2.5 h-3 w-14 bg-white/25 sm:mb-1 sm:mt-3" />
          <span className="mt-3 h-0.5 w-7 rounded-full bg-white/40" />
        </div>,
      ])}
    </div>
  );
}

// ---------------------------------------------------------------- /branches
function BranchesSkeleton() {
  const { t } = useI18n();
  return (
    <LoadingArea label="loadBranches" className="space-y-5">
      <PageTop title={t("branches")} tools="sm:w-[29.5rem]" />
      <div className="card divide-y divide-line overflow-hidden">
        {times(9).map((i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3.5 sm:grid-cols-[1.4fr_1fr_auto_auto]">
            <div>
              <Bone className="my-1 h-4 max-w-56" style={nameWidth(i)} />
              <Bone className="mt-2 h-3 w-20" />
            </div>
            <div className="hidden sm:block">
              <div className="flex justify-between">
                <Bone className="h-3 w-12" />
                <Bone className="h-3 w-8" />
              </div>
              <FillingBar index={i} size={96 - i * 9} className="mt-2 h-1.5 bg-line" />
            </div>
            <div className="flex -space-x-2 rtl:space-x-reverse">
              {times(1 + (i % 3)).map((n) => (
                <PersonBone key={n} size={34} className="ring-2 ring-white" />
              ))}
            </div>
            <Bone className="hidden size-4 sm:block" />
          </div>
        ))}
      </div>
    </LoadingArea>
  );
}

// ---------------------------------------------------------------- /dashboard
function DashboardSkeleton() {
  const { t } = useI18n();
  const [tab, setTab] = useState("overview");
  // The address isn't known while the first HTML is made, so the tab is read right after.
  useEffect(() => setTab(new URLSearchParams(window.location.search).get("tab") ?? "overview"), []);
  return (
    <LoadingArea label="loadDashboard" className="space-y-5">
      <div>
        <p className="text-3xl font-black">{t("navDashboard")}</p>
        <Bone className="my-1 h-3 w-40" />
      </div>
      <div className="overflow-hidden">
        <div className="inline-flex gap-1 rounded-2xl bg-surface p-1 ring-1 ring-inset ring-line">
          {times(6).map((i) => (
            <span key={i} className="flex h-9 w-28 items-center justify-center rounded-xl">
              <Bone className="h-3.5 w-16" />
            </span>
          ))}
        </div>
      </div>
      {tab === "overview" ? <OverviewBones /> : tab === "import" ? <ImportBones /> : <TableBones />}
    </LoadingArea>
  );
}

function OverviewBones() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[3, 2, 2, 4].map((digits, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center justify-between">
              <Bone className="h-3 w-16" />
              <Bone className="size-4 bg-jt-100" />
            </div>
            <div className="mt-2 text-3xl font-black text-ink-3/80">
              <RollingNumber digits={digits} />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {["bg-amber-100", "bg-jt-50"].map((c) => (
          <div key={c} className="card flex items-center gap-4 p-4">
            <Bone className={cn("size-12 rounded-2xl", c)} />
            <div className="flex-1 space-y-2">
              <Bone className="h-6 w-12" />
              <Bone className="h-3.5 w-36" />
            </div>
            <Bone className="h-9 w-16 rounded-[0.85rem] bg-jt-50" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <Bone className="mb-5 h-4 w-32" />
          <div className="space-y-3">
            {times(8).map((i) => (
              <div key={i}>
                <Bone className="mb-2 h-3.5" style={{ width: `${30 + ((i * 7) % 18)}%` }} />
                <FillingBar index={i} size={100 - i * 10} className="h-2.5 bg-bg" />
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <Bone className="mb-5 h-4 w-32" />
          <div className="space-y-3.5">
            {times(7).map((i) => (
              <div key={i} className="flex items-center gap-3">
                <PersonBone size={34} />
                <div className="flex-1">
                  <Bone className="mb-2 h-3.5 w-32" />
                  <FillingBar index={i} size={92 - i * 11} className="h-1.5 bg-bg" />
                </div>
                <Bone className="h-4 w-6" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TableBones() {
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Bone className="h-11 flex-1 rounded-[0.85rem] border border-line bg-surface" />
        <Bone className="h-11 w-28 rounded-[0.85rem] bg-jt" />
      </div>
      <div className="card overflow-hidden">
        <div className="h-10 border-b border-line bg-bg" />
        <RowBones rows={8} />
      </div>
    </div>
  );
}

function RowBones({ rows }: { rows: number }) {
  return (
    <div className="divide-y divide-line">
      {times(rows).map((i) => (
        <div key={i} className="flex h-16 items-center gap-6 px-4">
          <div className="flex-1">
            <Bone className="h-4 max-w-56" style={nameWidth(i)} />
          </div>
          <Bone className="hidden h-4 w-28 sm:block" />
          <Bone className="hidden h-4 w-32 md:block" />
          <Bone className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function ImportBones() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-line bg-surface px-6 py-12">
        <span className="load-pop flex size-16 items-center justify-center rounded-2xl bg-jt text-white">
          <FileSpreadsheet className="size-8" />
        </span>
        <Bone className="h-4 w-56 max-w-full" />
        <Bone className="h-3 w-36" />
      </div>
      <div className="card space-y-3 p-5">
        <Bone className="h-4 w-28" />
        <Bone className="h-3 w-full" />
        <Bone className="h-10 w-full rounded-[0.85rem] bg-jt-50" />
      </div>
    </div>
  );
}

/** The members tab reads its own list, after the page is already there. */
export function MembersSkeleton() {
  return (
    <LoadingArea label="loadMembers" className="card">
      <RowBones rows={4} />
    </LoadingArea>
  );
}

export function ImportSkeleton() {
  return (
    <LoadingArea label="loading">
      <ImportBones />
    </LoadingArea>
  );
}

// ---------------------------------------------------------------- /login
function LoginSkeleton() {
  const { t } = useI18n();
  return (
    <LoadingArea label="loadLogin" className="mx-auto max-w-4xl">
      <div className="grid overflow-hidden rounded-[2rem] bg-surface shadow-[var(--shadow-lift)] md:grid-cols-2">
        <div className="surface-glow hidden flex-col items-center justify-center gap-4 p-10 md:flex">
          <Rabbit size={190} float />
          <div className="text-2xl font-black">{t("appName")}</div>
        </div>
        <div className="space-y-5 p-8">
          <Bone className="h-7 w-40" />
          <Bone className="h-3.5 w-56 max-w-full" />
          {times(2).map((i) => (
            <div key={i}>
              <Bone className="mb-2 h-3 w-20" />
              <Bone className="h-11 rounded-[0.85rem] border border-line bg-surface" />
            </div>
          ))}
          <Bone className="h-12 rounded-[0.85rem] bg-jt/70" />
        </div>
      </div>
    </LoadingArea>
  );
}

// ---------------------------------------------------------------- / (below the search box)
/** `recent` is how many shippers this browser remembers. With a search already typed, the result takes its place. */
export function SearchSkeleton({ searching, recent, isMember }: { searching: boolean; recent: number; isMember: boolean }) {
  if (searching)
    return (
      <LoadingArea label="loadSearch" className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-line px-4 py-3.5">
            <Bone className="h-3 w-20" />
          </div>
          <div className="space-y-1 p-2">
            {times(5).map((i) => (
              <div key={i} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5", !i && "bg-jt-50")}>
                <PersonBone size={38} />
                <div className="flex-1 space-y-2">
                  <Bone className="h-4" style={nameWidth(i)} />
                  <Bone className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card overflow-hidden !rounded-[1.75rem] max-lg:hidden">
          <div className="surface-glow flex items-start gap-4 px-6 pb-7 pt-6">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-white p-3">
              <span className="load-print barcode block h-full w-full" />
            </span>
            <div className="flex-1 space-y-3">
              <Bone className="h-3 w-20 bg-white/25" />
              <Bone className="h-7 w-52 bg-white/25" />
              <Bone className="h-7 w-32 rounded-xl bg-white/20" />
            </div>
          </div>
          <div className="space-y-4 p-6">
            <div className="flex items-center gap-4 rounded-3xl p-4 ring-1 ring-jt/15">
              <PersonBone size={72} />
              <div className="flex-1 space-y-2.5">
                <Bone className="h-3 w-24" />
                <Bone className="h-5 w-44" />
                <Bone className="h-5 w-24" />
              </div>
            </div>
            {times(2).map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Bone className="size-8 rounded-full" />
                <div className="flex flex-1 items-center gap-3 rounded-2xl bg-bg p-2.5">
                  <PersonBone size={40} />
                  <Bone className="h-4 w-36" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </LoadingArea>
    );
  return (
    <LoadingArea label="loadSearch" className="grid gap-4 lg:grid-cols-3">
      <div className={cn("card p-4", isMember ? "lg:col-span-2" : "lg:col-span-3")}>
        <Bone className="mb-4 h-4 w-28" />
        {recent ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {times(recent).map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <Bone className="size-9 shrink-0 rounded-xl bg-jt-100" />
                <div className="flex-1 space-y-2">
                  <Bone className="h-3.5" style={nameWidth(i)} />
                  <Bone className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Bone className="my-1 h-3 w-48" />
        )}
      </div>
      {isMember && (
        <div className="card space-y-3 p-4">
          <Bone className="mb-4 h-4 w-28" />
          {times(3).map((i) => (
            <div key={i} className="flex items-center gap-2.5">
              <PersonBone size={36} />
              <div className="flex-1 space-y-2">
                <Bone className="h-3.5" style={nameWidth(i)} />
                <Bone className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      )}
    </LoadingArea>
  );
}
