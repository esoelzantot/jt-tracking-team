"use client";

import { Hand, Loader2, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Picker } from "@/components/Picker";
import { CopyButton, Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import {
  type Assignee,
  CASE_STATUSES,
  cleanDigits,
  DEDUCTION_PARTIES,
  dueAt,
  EMPTY_WORK,
  isClosed,
  type CaseWork,
  type DeductionParty,
  type SeizedCase,
  type Sla,
} from "@/lib/seized";
import { cn, fmt } from "@/lib/utils";
import { AssignPicker, type Candidate } from "./AssignPicker";
import { CaseStatusBadge, DayBars, useSlaLabel, useWhen } from "./bits";

interface Actions {
  take: () => Promise<boolean>;
  assign: (to: Assignee) => Promise<boolean>;
  release: () => Promise<boolean>;
  save: (w: CaseWork) => Promise<boolean>;
  remove: () => Promise<boolean>;
}

export function CasePanel({
  c,
  sla,
  shipper,
  access,
  mine,
  candidates,
  busy,
  actions,
  onClose,
}: {
  c: SeizedCase;
  sla: Sla;
  shipper?: string;
  access: "viewer" | "member" | "admin";
  mine: boolean;
  candidates: Candidate[] | null;
  busy: boolean;
  actions: Actions;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const slaLabel = useSlaLabel();
  const when = useWhen();
  const saved = (Object.keys(EMPTY_WORK) as (keyof CaseWork)[]).reduce((w, k) => ({ ...w, [k]: c[k] ?? EMPTY_WORK[k] }), EMPTY_WORK);
  const [draft, setDraft] = useState<CaseWork>(saved);
  const [amounts, setAmounts] = useState({ amountTaken: saved.amountTaken?.toString() ?? "", codAmount: saved.codAmount?.toString() ?? "" });
  const [tried, setTried] = useState(false);
  const canEdit = mine || (access === "admin" && !!c.assigneeName);
  const free = !c.assigneeName;

  const amount = (s: string) => {
    const v = cleanDigits(s).replace(/[,\s]/g, "");
    return v === "" ? null : Number(v);
  };
  const badAmount = (s: string) => {
    const v = amount(s);
    return v !== null && !(v >= 0 && v < 1_000_000);
  };
  const text = (s: string | null) => s?.trim() || null;
  const result: CaseWork = {
    ...draft,
    receiverPhone: text(draft.receiverPhone),
    shipperComment: text(draft.shipperComment),
    receiverComment: text(draft.receiverComment),
    amountTaken: amount(amounts.amountTaken),
    codAmount: amount(amounts.codAmount),
  };
  const dirty = canEdit && JSON.stringify(result) !== JSON.stringify(saved);
  const partyMissing = isClosed(draft.status) && !draft.deductionParty;
  const invalid = partyMissing || badAmount(amounts.amountTaken) || badAmount(amounts.codAmount);

  const close = () => {
    if (!busy && (!dirty || window.confirm(t("sz_discard")))) onClose();
  };
  const save = async () => {
    setTried(true);
    if (!invalid && (await actions.save(result))) onClose();
  };
  const assign = async (to: Assignee) => {
    if (!dirty || window.confirm(t("sz_discard"))) await actions.assign(to);
  };
  const leave = async () => {
    if (!dirty || window.confirm(t("sz_discard"))) await actions.release();
  };

  const set = (patch: Partial<CaseWork>) => setDraft((d) => ({ ...d, ...patch }));
  const fact = (label: string, value: React.ReactNode, copy?: string | null) =>
    value ? (
      <div>
        <dt className="text-sm text-ink-2">{label}</dt>
        <dd className="flex items-center gap-1 font-bold">
          <bdi className="break-words">{value}</bdi>
          {copy && <CopyButton value={copy} />}
        </dd>
      </div>
    ) : null;
  const money = (v: number | null | undefined) => v != null && `${fmt(v, lang)} ${t("sz_egp")}`;

  return (
    <Modal
      open
      onClose={close}
      title={t("sz_case")}
      wide
      footer={
        <>
          {access === "admin" && (
            <button
              onClick={async () => {
                if (window.confirm(t("confirmDelete")) && (await actions.remove())) onClose();
              }}
              disabled={busy}
              className="btn btn-ghost me-auto !px-2.5"
              aria-label={t("delete")}
              title={t("delete")}
            >
              <Trash2 className="size-4" />
            </button>
          )}
          {canEdit && (
            <button onClick={leave} disabled={busy} className="btn btn-ghost">
              <Undo2 className="size-4" />
              {t(mine ? "sz_give_up" : "sz_free_up")}
            </button>
          )}
          {canEdit ? (
            <button onClick={save} disabled={busy || !dirty} className="btn btn-primary">
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("save")}
            </button>
          ) : free && access === "member" ? (
            <button onClick={actions.take} disabled={busy} className="btn btn-primary">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Hand className="size-4" />}
              {t("sz_take")}
            </button>
          ) : (
            <button onClick={close} className="btn btn-soft">
              {t("close")}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <div className="rounded-2xl bg-bg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1">
              <span className="ltr-nums text-2xl font-black tracking-tight">{c.waybill}</span>
              <CopyButton value={c.waybill} />
            </span>
            <CaseStatusBadge status={c.status} />
          </div>
          <DayBars sla={sla} className="mt-3 [&>span]:h-2 [&>span]:bg-white" />
          <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm">
            <span className={cn("font-extrabold", sla.late && "text-jt-700")}>{slaLabel(sla)}</span>
            <span className="text-ink-2">
              {c.closedAt ? `${t("sz_closed_on")} ${when.dateTime(c.closedAt)}` : `${t("sz_due")} ${when.dateTime(dueAt(c.submittedAt) - 1)}`}
            </span>
          </div>
        </div>

        <section>
          <h3 className="mb-2 text-lg font-extrabold">{t("sz_incident")}</h3>
          <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {fact(t("sz_scenario"), t(`sz_scn_${c.scenario}`))}
            {fact(t("sz_second"), c.secondWaybill, c.secondWaybill)}
            {fact(t("sz_branch"), `${c.branch}، ${c.agency}`)}
            {fact(t("sz_account"), c.shipperAccount, c.shipperAccount)}
            {fact(t("sz_shipper_name"), shipper)}
            {fact(t("sz_registered_on"), when.dateTime(c.submittedAt))}
            {fact(t("sz_registered_by"), c.respondent)}
            {fact(t("sz_assignee"), c.assigneeName ?? t("sz_free"))}
          </dl>
          {c.details && (
            <div className="mt-4 rounded-2xl bg-bg p-4">
              <div className="text-sm text-ink-2">{t("sz_details")}</div>
              <p className="mt-1 whitespace-pre-wrap break-words font-semibold" dir="auto">
                {c.details}
              </p>
            </div>
          )}
        </section>

        {access !== "viewer" && (
          <section className="border-t-2 border-dashed border-line pt-5">
            <h3 className="mb-3 text-lg font-extrabold">{t("sz_work")}</h3>
            {access === "admin" && (
              <div className="mb-4">
                <span className="label">{t("sz_assign_to")}</span>
                <AssignPicker candidates={candidates} assigneeId={c.assigneeId} assigneeName={c.assigneeName} onAssign={assign} busy={busy} />
              </div>
            )}
            {canEdit ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <fieldset className="sm:col-span-2">
                  <legend className="label">{t("status")}</legend>
                  <div className="flex flex-wrap gap-2">
                    {CASE_STATUSES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={draft.status === s}
                        onClick={() => set({ status: s })}
                        className={cn("btn !rounded-full !py-1.5 text-sm ring-1", draft.status === s ? "bg-jt text-white ring-jt" : "text-ink-2 ring-line hover:bg-jt-50")}
                      >
                        {t(`sz_st_${s}`)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="sm:col-span-2">
                  <legend className="label">{t("sz_contracted")}</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {([true, false] as const).map((v) => (
                      <button
                        key={String(v)}
                        type="button"
                        aria-pressed={draft.contracted === v}
                        onClick={() => set({ contracted: draft.contracted === v ? null : v })}
                        className={cn("rounded-xl px-3 py-2.5 text-start ring-1 transition", draft.contracted === v ? "bg-jt-50 ring-2 ring-jt" : "ring-line hover:bg-jt-50")}
                      >
                        <span className="block font-extrabold">{t(v ? "sz_yes" : "sz_no")}</span>
                        <span className="text-sm text-ink-2">{t(v ? "sz_yes_hint" : "sz_no_hint")}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                {(["shipperComment", "receiverComment"] as const).map((k) => (
                  <div key={k}>
                    <label className="label" htmlFor={`w-${k}`}>
                      {t(k === "shipperComment" ? "sz_shipper_comment" : "sz_receiver_comment")}
                    </label>
                    <textarea id={`w-${k}`} rows={3} dir="auto" maxLength={2000} className="input resize-y" value={draft[k] ?? ""} onChange={(e) => set({ [k]: e.target.value })} />
                  </div>
                ))}
                {(["amountTaken", "codAmount"] as const).map((k) => (
                  <div key={k}>
                    <label className="label" htmlFor={`w-${k}`}>
                      {t(k === "amountTaken" ? "sz_amount" : "sz_cod")} ({t("sz_egp")})
                    </label>
                    <input id={`w-${k}`} dir="ltr" inputMode="decimal" className="input font-bold aria-invalid:border-jt" aria-invalid={badAmount(amounts[k])} value={amounts[k]} onChange={(e) => setAmounts((a) => ({ ...a, [k]: e.target.value }))} />
                    {badAmount(amounts[k]) && <p className="mt-1 text-sm font-semibold text-jt-700">{t("sz_amount_bad")}</p>}
                  </div>
                ))}
                <div>
                  <label className="label" htmlFor="w-phone">
                    {t("sz_receiver_phone")}
                  </label>
                  <input id="w-phone" type="tel" dir="ltr" maxLength={30} className="input min-h-11 font-bold" value={draft.receiverPhone ?? ""} onChange={(e) => set({ receiverPhone: e.target.value })} />
                </div>
                <div>
                  <span className="label">{t("sz_party")}</span>
                  <Picker
                    value={draft.deductionParty}
                    onChange={(v) => set({ deductionParty: v as DeductionParty | null })}
                    options={DEDUCTION_PARTIES.map((p) => ({ value: p, label: t(`sz_party_${p}`) }))}
                    placeholder={t("sz_choose")}
                    ariaLabel={t("sz_party")}
                  />
                  {partyMissing && <p className={cn("mt-1 text-sm font-semibold", tried ? "text-jt-700" : "text-ink-2")}>{t("sz_party_needed")}</p>}
                </div>
              </div>
            ) : (
              <>
                <p className="mb-3 rounded-xl bg-bg p-3 text-sm font-semibold text-ink-2">
                  {free ? t(access === "admin" ? "sz_assign_first" : "sz_take_first") : <><bdi>{c.assigneeName}</bdi> {t("sz_with_other")}</>}
                </p>
                <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                  {fact(t("sz_team"), t(c.contracted == null ? "sz_team_unset" : c.contracted ? "sz_team_kaccount" : "sz_team_complaints"))}
                  {fact(t("sz_receiver_phone"), c.receiverPhone, c.receiverPhone)}
                  {fact(t("sz_shipper_comment"), c.shipperComment)}
                  {fact(t("sz_receiver_comment"), c.receiverComment)}
                  {fact(t("sz_amount"), money(c.amountTaken))}
                  {fact(t("sz_cod"), money(c.codAmount))}
                  {fact(t("sz_party"), c.deductionParty && t(`sz_party_${c.deductionParty}`))}
                </dl>
              </>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}
