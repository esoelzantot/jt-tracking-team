"use client";

import { Building2, Hand, Store, UserRound } from "lucide-react";
import { CopyButton } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { SeizedCase, Sla } from "@/lib/seized";
import { cn } from "@/lib/utils";
import { CaseStatusBadge, DayBars, useSlaLabel, useWhen } from "./bits";

export function CaseTicket({
  c,
  sla,
  shipper,
  mine,
  onOpen,
  onTake,
  assign,
  busy,
}: {
  c: SeizedCase;
  sla: Sla;
  shipper?: string;
  mine: boolean;
  onOpen: () => void;
  /** Set when this person can take the case. */
  onTake?: () => void;
  /** Set when this person can give the case to someone. */
  assign?: React.ReactNode;
  busy: boolean;
}) {
  const { t } = useI18n();
  const slaLabel = useSlaLabel();
  const when = useWhen();
  return (
    <li className={cn("ticket card grid min-w-0 grid-rows-[auto_1fr] transition-shadow hover:shadow-[var(--shadow-lift)] md:grid-cols-[8.5rem_minmax(0,1fr)] md:grid-rows-none", sla.stage === "late" ? "ticket-late" : mine && "border-ink/40")}>
      <div className="ticket-stub flex items-center justify-between gap-2 px-3.5 py-2.5 md:flex-col md:items-stretch md:justify-center">
        <span className={cn("text-sm font-extrabold leading-snug", sla.stage === "late" ? "text-jt-700" : "text-ink")}>{slaLabel(sla)}</span>
        <DayBars sla={sla} className="w-24 md:w-full" />
        <span className="hidden text-xs font-medium text-ink-2 md:block">{when.date(c.submittedAt)}</span>
      </div>

      <div className="flex min-w-0 flex-col px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
          <button onClick={onOpen} className="ltr-nums rounded-md text-base font-black tracking-tight outline-none hover:text-jt focus-visible:ring-2 focus-visible:ring-jt">
            {c.waybill}
          </button>
          <CopyButton value={c.waybill} />
          <span className="ms-auto">
            <CaseStatusBadge status={c.status} />
          </span>
        </div>
        <p className="text-sm font-semibold text-ink-2">{t(`sz_scn_${c.scenario}`)}</p>
        <div className="mt-1 flex min-w-0 gap-x-3 text-xs text-ink-2">
          <span className="flex shrink-0 items-center gap-1">
            <Building2 className="size-3.5 text-ink-3" />
            <bdi>{c.branch}</bdi>
          </span>
          {(shipper || c.shipperAccount) && (
            <span className="flex min-w-0 items-center gap-1">
              <Store className="size-3.5 shrink-0 text-ink-3" />
              <bdi className="truncate">{shipper ?? c.shipperAccount}</bdi>
            </span>
          )}
        </div>
        <div className="mt-auto flex items-center gap-2 pt-2.5">
          {assign ? (
            <div className="min-w-0 flex-1">{assign}</div>
          ) : (
            <span className={cn("flex min-w-0 flex-1 items-center gap-1 text-xs", mine ? "font-bold text-jt-700" : "text-ink-2")}>
              <UserRound className="size-3.5 shrink-0 text-ink-3" />
              <bdi className="truncate">{c.assigneeName ?? t("sz_free")}</bdi>
            </span>
          )}
          {onTake && (
            <button onClick={onTake} disabled={busy} className="btn btn-primary shrink-0 !px-3 !py-1.5 text-sm">
              <Hand className="size-4" />
              {t("sz_take")}
            </button>
          )}
          <button onClick={onOpen} className="btn btn-soft shrink-0 !px-3 !py-1.5 text-sm" aria-label={`${t("openProfile")} ${c.waybill}`}>
            {t("openProfile")}
          </button>
        </div>
      </div>
    </li>
  );
}
