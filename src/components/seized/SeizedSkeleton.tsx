"use client";

import { Bone, LoadingArea } from "@/components/loading/bones";
import { Rabbit } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { STAGES } from "@/lib/seized";
import { cn } from "@/lib/utils";

const PARCELS = 5;

/** The road while the cases are on their way: parcels travel along the three days towards the finish line. */
export function RoadSkeleton() {
  const { t } = useI18n();
  return (
    <div aria-hidden className="relative grid grid-cols-3 gap-y-3 md:grid-cols-[1fr_1fr_1fr_1.25fr]">
      {STAGES.map((s, i) => {
        const late = s === "late";
        return (
          <div
            key={s}
            className={cn(
              "relative flex flex-col justify-between p-3 sm:p-4",
              late
                ? "col-span-3 min-h-35 rounded-2xl bg-white text-jt-700 md:col-span-1 md:min-h-38 md:rounded-s-none md:rounded-e-3xl"
                : cn("min-h-36 bg-black/15", i === 0 && "rounded-s-2xl md:rounded-s-3xl", i === 2 && "rounded-e-2xl md:rounded-e-none", i > 0 && "border-s border-dashed border-white/35"),
            )}
          >
            {late && <span className="finish-line absolute inset-y-0 start-0 hidden w-3 md:block" />}
            <span className={cn("h-5 text-sm font-bold", late && "md:ps-4")}>{t(`sz_stage_${s}`)}</span>
            {!late && <span className="mb-auto mt-11 h-px bg-white/40" />}
            <Bone className={cn("h-9 w-10 rounded-lg", late ? "bg-jt-100 md:ms-4 md:h-12" : "bg-white/20")} />
            {late && <Rabbit size={74} className="absolute -top-9 end-3 hidden md:block" />}
          </div>
        );
      })}
      {/* The three days are 3 of 4.25 columns wide on a computer, and the full width on a phone. */}
      <div className="absolute start-0 top-[4.125rem] h-2.5 w-full overflow-hidden sm:top-[4.375rem] md:w-[70.58%]">
        {Array.from({ length: PARCELS }, (_, i) => (
          <span key={i} className="load-travel absolute inset-0" style={{ animationDelay: `${i * -0.9}s` }}>
            <span className="block size-2.5 rounded-[3px] bg-white shadow-sm" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Search, filters and tickets; the three bars on each ticket fill up one day at a time. */
export function CasesSkeleton() {
  return (
    <LoadingArea label="loadSeized" className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Bone className="h-12 flex-1 basis-72 rounded-2xl border border-line bg-surface" />
          <Bone className="h-12 w-28 rounded-2xl border border-line bg-surface" />
          <Bone className="h-12 w-52 rounded-2xl border border-line bg-surface max-sm:flex-1" />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex min-w-0 gap-2 overflow-hidden py-1 max-lg:basis-full lg:flex-1">
            {["w-20", "w-24", "w-24", "w-40", "w-36", "w-24", "w-28"].map((w, i) => (
              <Bone key={i} className={cn("h-8 shrink-0 rounded-full", w, i ? "bg-surface ring-1 ring-inset ring-line" : "bg-jt")} />
            ))}
          </div>
          <Bone className="h-10 w-60 rounded-[0.85rem] bg-surface ring-1 ring-inset ring-line max-lg:w-full max-lg:sm:w-60" />
        </div>
      </div>
      <div className="space-y-4">
        <Bone className="mb-5 mt-1 h-3 w-24" />
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <div key={i} className="ticket card grid min-w-0 grid-rows-[auto_1fr] md:grid-cols-[8.5rem_minmax(0,1fr)] md:grid-rows-none">
              <div className="ticket-stub flex items-center justify-between gap-2 px-3.5 py-2.5 md:flex-col md:items-stretch md:justify-center">
                <Bone className="my-0.5 h-4 w-20" />
                <span className="flex w-24 gap-1 md:w-full">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <span className={cn("load-day block h-full rounded-full bg-jt", `load-day-${d + 1}`)} />
                    </span>
                  ))}
                </span>
                <Bone className="hidden h-3 w-16 md:block" />
              </div>
              <div className="min-w-0 px-3.5 py-3">
                <div className="flex h-6 items-center justify-between">
                  <Bone className="h-5 w-32" />
                  <Bone className="h-5 w-20 rounded-full" />
                </div>
                <Bone className="mt-1 h-3.5 w-44 max-w-full" />
                <div className="mt-2 flex gap-3">
                  <Bone className="h-3 w-20" />
                  <Bone className="h-3 w-16" />
                </div>
                <div className="flex items-center justify-between pt-2.5">
                  <Bone className="h-3 w-24" />
                  <Bone className="h-8 w-16 rounded-[0.85rem] bg-jt-50" />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-1.5 pt-2">
          <Bone className="h-10 w-20 rounded-[0.85rem] bg-surface ring-1 ring-inset ring-line" />
          <Bone className="size-10 rounded-[0.85rem] bg-jt" />
          <Bone className="h-10 w-20 rounded-[0.85rem] bg-surface ring-1 ring-inset ring-line" />
        </div>
      </div>
    </LoadingArea>
  );
}
