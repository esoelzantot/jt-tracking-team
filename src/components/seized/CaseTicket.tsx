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
    <li className={cn("ticket card grid transition-shadow hover:shadow-[var(--shadow-lift)] md:grid-cols-[13rem_1fr]", mine && "border-jt/40")}>
      <div className="ticket-stub flex items-center justify-between gap-3 px-4 py-3 md:flex-col md:items-stretch md:justify-center md:py-4">
        <span className={cn("text-sm font-extrabold", sla.stage === "late" ? "text-jt-700" : "text-ink")}>{slaLabel(sla)}</span>
        <DayBars sla={sla} className="w-24 md:w-full" />
        <span className="hidden text-xs font-medium text-ink-2 md:block">{when.date(c.submittedAt)}</span>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
        <div className="min-w-0 flex-1 basis-72">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button onClick={onOpen} className="ltr-nums rounded-md text-lg font-black tracking-tight outline-none hover:text-jt focus-visible:ring-2 focus-visible:ring-jt">
              {c.waybill}
            </button>
            <CopyButton value={c.waybill} />
            <CaseStatusBadge status={c.status} />
          </div>
          <p className="mt-0.5 font-semibold text-ink-2">{t(`sz_scn_${c.scenario}`)}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
            <span className="flex items-center gap-1.5">
              <Building2 className="size-3.5 text-ink-3" />
              <bdi>{c.branch}</bdi>
            </span>
            {(shipper || c.shipperAccount) && (
              <span className="flex min-w-0 items-center gap-1.5">
                <Store className="size-3.5 shrink-0 text-ink-3" />
                <bdi className="truncate">{shipper ?? c.shipperAccount}</bdi>
              </span>
            )}
            <span className={cn("flex items-center gap-1.5", mine && "font-bold text-jt-700")}>
              <UserRound className="size-3.5 text-ink-3" />
              <bdi>{c.assigneeName ?? t("sz_free")}</bdi>
            </span>
          </div>
        </div>
        <div className={cn("flex shrink-0 gap-2", !!assign && "w-full sm:w-auto")}>
          {assign && <div className="min-w-0 flex-1 sm:w-52">{assign}</div>}
          {onTake && (
            <button onClick={onTake} disabled={busy} className="btn btn-primary">
              <Hand className="size-4" />
              {t("sz_take")}
            </button>
          )}
          <button onClick={onOpen} className="btn btn-soft" aria-label={`${t("openProfile")} ${c.waybill}`}>
            {t("openProfile")}
          </button>
        </div>
      </div>
    </li>
  );
}
