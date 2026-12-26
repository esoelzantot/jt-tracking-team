"use client";

import { cn, fmt } from "@/lib/utils";
import { useI18n, type DictKey } from "@/lib/i18n";
import { SLA_DAYS, type CaseStatus, type Sla } from "@/lib/seized";

const TONE: Record<CaseStatus, [string, string]> = {
  pending: ["bg-zinc-100 text-zinc-700 ring-zinc-200", "bg-zinc-400"],
  waiting_shipper: ["bg-amber-50 text-amber-800 ring-amber-200", "bg-warn"],
  waiting_customer: ["bg-sky-50 text-sky-800 ring-sky-200", "bg-sky-500"],
  solved: ["bg-emerald-50 text-emerald-800 ring-emerald-200", "bg-ok"],
  not_solved: ["bg-ink text-white ring-ink", "bg-jt"],
};

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1", TONE[status][0])}>
      <span className={cn("size-1.5 rounded-full", TONE[status][1])} />
      {t(`sz_st_${status}`)}
    </span>
  );
}

/** "Overdue by 4 working days", "Last day", "Closed on time"… */
export function useSlaLabel() {
  const { t, lang } = useI18n();
  return (s: Sla) => {
    if (s.stage === "closed") return t(s.late ? "sz_closed_late" : "sz_on_time");
    if (!s.late) return t(`sz_stage_${s.stage}` as DictKey);
    const days = Math.floor(s.used - SLA_DAYS);
    if (!days) return `${t("sz_late_by")} ${t("sz_less_day")}`;
    if (days === 2 && lang === "ar") return `${t("sz_late_by")} ${t("sz_day_two")}`;
    // Arabic: 3 to 10 take the plural, everything else the singular.
    const few = lang === "ar" ? days % 100 >= 3 && days % 100 <= 10 : days > 1;
    return `${t("sz_late_by")} ${fmt(days, lang)} ${t(few ? "sz_day_few" : "sz_day_one")}`;
  };
}

/** The road in miniature: one bar per working day, filled as time passes. */
export function DayBars({ sla, className }: { sla: Sla; className?: string }) {
  const closed = sla.stage === "closed";
  return (
    <span className={cn("flex gap-1", className)} aria-hidden>
      {Array.from({ length: SLA_DAYS }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <span
            className={cn("block h-full rounded-full", sla.late ? "bg-jt" : closed ? "bg-ok" : i === 2 ? "bg-warn" : "bg-ink")}
            style={{ width: `${Math.max(0, Math.min(1, sla.used - i)) * 100}%` }}
          />
        </span>
      ))}
    </span>
  );
}

export function useWhen() {
  const { lang } = useI18n();
  const locale = lang === "ar" ? "ar-EG" : "en-GB";
  return {
    date: (ms: number) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(ms),
    dateTime: (ms: number) => new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(ms),
  };
}
