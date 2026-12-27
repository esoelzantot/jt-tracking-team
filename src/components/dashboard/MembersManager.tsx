"use client";

import { KeyRound, Loader2, Plus, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { MembersSkeleton } from "@/components/loading/PageSkeleton";
import { EmptyState, Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { NewMember } from "@/lib/repo";
import { useStore } from "@/lib/store";
import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";

const blank: NewMember = { name: "", email: "", password: "" };

export function MembersManager({ notify }: { notify: (m: string) => void }) {
  const { t } = useI18n();
  const { repo } = useStore();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [form, setForm] = useState<NewMember | null>(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(
    () =>
      repo.subscribeMembers(setMembers, (e) => {
        setMembers([]);
        notify(`${t("error")}: ${e.message}`);
      }),
    [repo, notify, t],
  );

  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key);
    try {
      notify(await action());
    } catch (e) {
      notify(`${t("error")}: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const member = { name: form.name.trim(), email: form.email.trim(), password: form.password };
    if (!member.name) return setFormError(t("required"));
    setBusy("add");
    setFormError("");
    try {
      await repo.addMember(member);
      notify(t("saved"));
      setForm(null);
    } catch (e) {
      const { code, message } = e as { code?: string; message: string };
      setFormError(code === "auth/invalid-credential" || code === "auth/wrong-password" ? t("accountExists") : message.replace("Firebase: ", ""));
    } finally {
      setBusy(null);
    }
  };

  const field = (key: keyof NewMember, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label className="label" htmlFor={`member-${key}`}>
        {label}
      </label>
      <input
        id={`member-${key}`}
        required
        className="input"
        value={form?.[key] ?? ""}
        onChange={(e) => setForm((f) => f && { ...f, [key]: e.target.value })}
        {...props}
      />
    </div>
  );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm text-ink-2">{t("membersBody")}</p>
          <button
            onClick={() => {
              setFormError("");
              setForm({ ...blank });
            }}
            className="btn btn-primary"
          >
            <Plus className="size-4" />
            {t("addMember")}
          </button>
        </div>

        {!members ? (
          <MembersSkeleton />
        ) : !members.length ? (
          <EmptyState title={t("noMembers")} />
        ) : (
          <ul className="card divide-y divide-line">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="truncate font-extrabold">{m.name}</div>
                  <div className="truncate text-start text-xs text-ink-3">
                    <bdi>{m.email}</bdi>
                  </div>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-bold ring-1",
                    m.active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200",
                  )}
                >
                  {m.active ? t("accessOn") : t("accessOff")}
                </span>
                <button
                  disabled={busy !== null}
                  onClick={() => run(m.id, async () => (await repo.sendPasswordReset(m.email), t("resetSent")))}
                  className="btn btn-ghost !p-2"
                  title={t("resetPassword")}
                  aria-label={`${t("resetPassword")}: ${m.name}`}
                >
                  <KeyRound className="size-4" />
                </button>
                <button
                  disabled={busy !== null}
                  onClick={() => run(m.id, async () => (await repo.setMemberActive(m.id, !m.active), t("saved")))}
                  className="btn btn-soft"
                >
                  {m.active ? t("stopAccess") : t("restoreAccess")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card space-y-3 p-5">
        <h3 className="font-extrabold">{t("publicSearch")}</h3>
        <p className="text-sm text-ink-2">{t("publicSearchBody")}</p>
        <button
          disabled={busy !== null}
          onClick={() => run("sync", async () => `${await repo.syncPublic()} ${t("recordsUpdated")}`)}
          className="btn btn-soft w-full"
        >
          <RefreshCw className={cn("size-4", busy === "sync" && "animate-spin")} />
          {t("refreshPublic")}
        </button>
      </div>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={t("addMember")}
        footer={
          <>
            <button onClick={() => setForm(null)} className="btn btn-ghost">
              {t("cancel")}
            </button>
            <button type="submit" form="add-member" disabled={busy !== null} className="btn btn-primary">
              {busy === "add" && <Loader2 className="size-4 animate-spin" />}
              {t("save")}
            </button>
          </>
        }
      >
        <form id="add-member" onSubmit={add} className="space-y-4">
          {field("name", t("memberName"), { autoComplete: "off" })}
          {field("email", t("email"), { type: "email", dir: "ltr", autoComplete: "off" })}
          {field("password", t("password"), { type: "password", dir: "ltr", minLength: 6, autoComplete: "new-password" })}
          <p className="text-xs text-ink-3">{t("passwordHint")}</p>
          {formError && <p className="rounded-xl bg-jt-50 p-2.5 text-sm font-semibold text-jt-700">{formError}</p>}
        </form>
      </Modal>
    </div>
  );
}
