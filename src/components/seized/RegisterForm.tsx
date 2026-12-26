"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Picker } from "@/components/Picker";
import { Modal } from "@/components/ui";
import { AGENCY_OF, DELIVERY_BRANCHES } from "@/lib/deliveryBranches";
import { useI18n } from "@/lib/i18n";
import { cleanCode, isAccount, isWaybill, SCENARIOS, type Scenario, type SeizedCase } from "@/lib/seized";
import { DuplicateCaseError, getSeizedRepo } from "@/lib/seizedRepo";
import { cn } from "@/lib/utils";

const blank = { waybill: "", second: "", account: "", noAccount: false, shipperName: "", details: "" };
const REMEMBER = "jt-hub:seized-branch";
type Field = "waybill" | "second" | "account" | "branch" | "scenario" | "details" | "respondent";

export function RegisterForm({
  open,
  onClose,
  onDone,
  onOpenCase,
  cases,
  shipperName,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (waybill: string) => void;
  onOpenCase: (id: string) => void;
  cases: SeizedCase[];
  shipperName: (account: string | null) => string | undefined;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(blank);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [respondent, setRespondent] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** A waybill the server says is taken, though the list here didn't have it yet. */
  const [taken, setTaken] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // The same person registers for the same branch every time.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMEMBER) || "{}");
      if (AGENCY_OF.has(saved.branch)) setBranch(saved.branch);
      if (typeof saved.respondent === "string") setRespondent(saved.respondent);
    } catch {}
  }, []);

  const waybill = cleanCode(form.waybill);
  const second = cleanCode(form.second);
  const account = cleanCode(form.account);
  const existing = isWaybill(waybill) && (cases.some((c) => c.id === waybill) || taken === waybill);
  const known = !form.noAccount && isAccount(account) ? shipperName(account) : undefined;

  const errors: Partial<Record<Field, string>> = {
    waybill: !waybill ? t("required") : !isWaybill(waybill) ? t("sz_waybill_bad") : existing ? t("sz_waybill_dup") : undefined,
    second: !second ? undefined : !isWaybill(second) ? t("sz_waybill_bad") : second === waybill ? t("sz_second_same") : undefined,
    account: form.noAccount ? undefined : !account ? t("required") : isAccount(account) ? undefined : t("sz_account_bad"),
    branch: branch ? undefined : t("required"),
    scenario: scenario ? undefined : t("required"),
    details: form.details.trim() ? undefined : t("required"),
    respondent: respondent.trim() ? undefined : t("required"),
  };
  // A duplicate, or two equal numbers, is worth saying before the form is sent.
  const early = (f: Field) => (f === "waybill" && existing) || (f === "second" && !!second && second === waybill);
  const shown = (f: Field) => (tried || early(f) ? errors[f] : undefined);

  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }));
  const dirty = Boolean(form.waybill || form.second || form.account || form.shipperName || form.details || scenario);
  const reset = () => {
    setForm(blank);
    setScenario(null);
    setTried(false);
    setError("");
  };
  const close = () => {
    if (busy || (dirty && !window.confirm(t("sz_discard")))) return;
    reset();
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError("");
    const first = (Object.keys(errors) as Field[]).find((k) => errors[k]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"] :is(input, textarea, button)`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await getSeizedRepo().register({
        waybill,
        secondWaybill: second || null,
        shipperAccount: form.noAccount ? null : account,
        shipperName: known ?? (form.shipperName.trim() || null),
        agency: AGENCY_OF.get(branch!)!,
        branch: branch!,
        scenario: scenario!,
        details: form.details.trim(),
        respondent: respondent.trim(),
      });
      try {
        localStorage.setItem(REMEMBER, JSON.stringify({ branch, respondent: respondent.trim() }));
      } catch {}
      reset();
      onDone(waybill);
    } catch (e) {
      if (e instanceof DuplicateCaseError) setTaken(waybill);
      else setError(t("sz_save_failed"));
    } finally {
      setBusy(false);
    }
  };

  const branchOptions = useMemo(
    () => Object.entries(DELIVERY_BRANCHES).flatMap(([agency, list]) => list.map((b) => ({ value: b, label: b, hint: agency, group: agency }))),
    [],
  );

  const field = (name: Field, label: string, control: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string }) => React.ReactNode, hint?: React.ReactNode, optional?: boolean) => {
    const err = shown(name);
    return (
      <div data-field={name}>
        <label className="label" htmlFor={`sz-${name}`}>
          {label} {optional && <span className="font-medium text-ink-2">({t("sz_optional")})</span>}
        </label>
        {control({ id: `sz-${name}`, "aria-invalid": !!err, "aria-describedby": `sz-${name}-note` })}
        <div id={`sz-${name}-note`} className="mt-1 text-sm">
          {err ? <span className="font-semibold text-jt-700">{err}</span> : hint && <span className="text-ink-2">{hint}</span>}
        </div>
      </div>
    );
  };
  const code = "input font-bold tracking-wide aria-invalid:border-jt";

  return (
    <Modal
      open={open}
      onClose={close}
      title={t("sz_register")}
      wide
      footer={
        <>
          <button onClick={close} disabled={busy} className="btn btn-ghost">
            {t("cancel")}
          </button>
          <button type="submit" form="register-seized" disabled={busy} className="btn btn-primary">
            {busy && <Loader2 className="size-4 animate-spin" />}
            {t("sz_register")}
          </button>
        </>
      }
    >
      <form id="register-seized" ref={formRef} onSubmit={submit} noValidate className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <div>
          {field(
            "waybill",
            t("sz_waybill"),
            (p) => <input {...p} autoFocus dir="ltr" autoComplete="off" placeholder="JEG000000000000" className={code} value={form.waybill} onChange={(e) => set({ waybill: e.target.value })} />,
            t("sz_waybill_hint"),
          )}
          {existing && cases.some((c) => c.id === waybill) && (
            <button
              type="button"
              className="mt-1 text-sm font-bold text-jt underline underline-offset-4"
              onClick={() => {
                reset();
                onOpenCase(waybill);
              }}
            >
              {t("sz_open_case")}
            </button>
          )}
        </div>
        {field(
          "second",
          t("sz_second"),
          (p) => <input {...p} dir="ltr" autoComplete="off" placeholder="JEG000000000000" className={code} value={form.second} onChange={(e) => set({ second: e.target.value })} />,
          t("sz_second_hint"),
          true,
        )}

        <fieldset data-field="scenario" className="sm:col-span-2" aria-describedby="sz-scenario-note">
          <legend className="label">{t("sz_scenario")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SCENARIOS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scenario === s}
                onClick={() => setScenario(s)}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-start text-sm font-bold ring-1 transition",
                  scenario === s ? "bg-jt text-white ring-jt" : "ring-line hover:bg-jt-50 hover:ring-jt/40",
                )}
              >
                {t(`sz_scn_${s}`)}
              </button>
            ))}
          </div>
          <div id="sz-scenario-note" className="mt-1 text-sm font-semibold text-jt-700">
            {shown("scenario")}
          </div>
        </fieldset>

        <div>
          {field(
            "account",
            t("sz_account"),
            (p) => (
              <input {...p} dir="ltr" autoComplete="off" placeholder="J0086000000" disabled={form.noAccount} className={cn(code, "disabled:bg-bg disabled:opacity-60")} value={form.noAccount ? "" : form.account} onChange={(e) => set({ account: e.target.value })} />
            ),
          )}
          <label className="mt-1 flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold text-ink-2">
            <input type="checkbox" className="size-4 accent-jt" checked={form.noAccount} onChange={(e) => set({ noAccount: e.target.checked })} />
            {t("sz_account_unknown")}
          </label>
        </div>
        <div>
          <label className="label" htmlFor="sz-shipper-name">
            {t("sz_shipper_name")} <span className="font-medium text-ink-2">({t("sz_optional")})</span>
          </label>
          <input id="sz-shipper-name" className="input disabled:bg-bg" maxLength={120} disabled={!!known} value={known ?? form.shipperName} onChange={(e) => set({ shipperName: e.target.value })} />
        </div>

        <div data-field="branch">
          <span className="label">{t("sz_branch")}</span>
          <Picker value={branch} onChange={setBranch} options={branchOptions} placeholder={t("sz_choose")} searchPlaceholder={t("searchBranches")} ariaLabel={t("sz_branch")} />
          <div className="mt-1 text-sm font-semibold text-jt-700">{shown("branch")}</div>
        </div>
        {field("respondent", t("sz_respondent"), (p) => (
          <input {...p} maxLength={80} autoComplete="name" className="input min-h-11 aria-invalid:border-jt" value={respondent} onChange={(e) => setRespondent(e.target.value)} />
        ))}

        <div className="sm:col-span-2">
          {field(
            "details",
            t("sz_details"),
            (p) => <textarea {...p} rows={4} maxLength={2000} className="input resize-y aria-invalid:border-jt" value={form.details} onChange={(e) => set({ details: e.target.value })} />,
            t("sz_details_hint"),
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-jt-50 p-2.5 text-sm font-semibold text-jt-700 sm:col-span-2">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
