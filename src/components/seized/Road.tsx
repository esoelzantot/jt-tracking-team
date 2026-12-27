"use client";

import { Check } from "lucide-react";
import { motion } from "framer-motion";
import { Rabbit } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { cn, fmt, hashString } from "@/lib/utils";
import { STAGES, type SeizedCase, type Stage, type StageFilter } from "@/lib/seized";

export interface Parcel {
  c: SeizedCase;
  stage: Stage;
  used: number;
}

const MAX_DOTS = 34; // more than this and the overdue parcels run into the rabbit

/**
 * The three working days drawn as a road. Every open case is a parcel, placed by how much of its time
 * has passed; past the finish line it's overdue. Each stretch is also a filter.
 */
export function Road({ parcels, stage, onStage }: { parcels: Parcel[]; stage: StageFilter | null; onStage: (s: Stage | null) => void }) {
  const { t, lang } = useI18n();
  return (
    <div role="group" aria-label={t("sz_road")} className="relative grid grid-cols-3 gap-y-3 md:grid-cols-[1fr_1fr_1fr_1.25fr]">
      {STAGES.map((s, i) => {
        const here = parcels.filter((p) => p.stage === s);
        const on = stage === s;
        const late = s === "late";
        return (
          <button
            key={s}
            type="button"
            aria-pressed={on}
            onClick={() => onStage(on ? null : s)}
            className={cn(
              "group relative flex min-h-36 flex-col justify-between p-3 text-start outline-none transition-colors focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-white/70 sm:p-4",
              late
                ? "col-span-3 min-h-28 rounded-2xl bg-white text-jt-700 md:col-span-1 md:min-h-36 md:rounded-s-none md:rounded-e-3xl"
                : cn("bg-black/15 text-white hover:bg-black/25", i === 0 && "rounded-s-2xl md:rounded-s-3xl", i === 2 && "rounded-e-2xl md:rounded-e-none", i > 0 && "border-s border-dashed border-white/35"),
              on && !late && "bg-black/40 hover:bg-black/40",
              on && late && "ring-4 ring-ink/60",
            )}
          >
            {late && <span aria-hidden className="finish-line absolute inset-y-0 start-0 hidden w-3 md:block" />}
            <span className={cn("flex h-5 items-center gap-2", late && "md:ps-4")}>
              <span className="text-sm font-bold">{t(`sz_stage_${s}`)}</span>
              {on && (
                <span className={cn("flex size-5 items-center justify-center rounded-full", late ? "bg-jt text-white" : "bg-white text-jt")}>
                  <Check className="size-3.5" />
                </span>
              )}
            </span>

            <span aria-hidden className={cn("relative my-2 block h-9", late && "md:ms-4")}>
              {!late && <span className="absolute inset-x-0 bottom-0 h-px bg-white/40" />}
              {here.slice(0, MAX_DOTS).map((p, n) => {
                const x = late ? (n % 20) * 5 : (p.used - i) * 92;
                const y = late ? Math.floor(n / 20) * 15 : hashString(p.c.id) % 24;
                return (
                  <motion.span
                    key={p.c.id}
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(n * 0.015, 0.4) + i * 0.08, type: "spring", damping: 16, stiffness: 260 }}
                    className={cn("absolute size-2.5 rounded-[3px]", late ? "bg-jt" : "bg-white shadow-sm")}
                    style={{ insetInlineStart: `${x}%`, bottom: y }}
                  />
                );
              })}
            </span>

            <span className={cn("text-4xl font-black leading-none", late && "md:ps-4 md:text-5xl")}>{fmt(here.length, lang)}</span>
            {late && <Rabbit size={74} className="absolute -top-9 end-3 hidden md:block" />}
          </button>
        );
      })}
    </div>
  );
}
