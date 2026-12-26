"use client";

import { useState } from "react";
import { Rabbit } from "@/components/ui";
import { firebaseEnabled } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";

export function Login() {
  const { t } = useI18n();
  const { repo } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await repo.signIn(email.trim(), password);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      const wrong = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(code);
      setErr(wrong ? t("loginWrong") : (e as Error).message.replace("Firebase: ", ""));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-[2rem] bg-surface shadow-[var(--shadow-lift)] md:grid-cols-2">
      <div className="surface-glow relative hidden flex-col items-center justify-center gap-4 p-10 md:flex">
        <Rabbit size={190} float />
        <div className="text-center text-2xl font-black">{t("appName")}</div>
      </div>
      <form onSubmit={submit} className="space-y-4 p-8">
        <div>
          <h1 className="text-2xl font-black">{t("loginTitle")}</h1>
          <p className="mt-1 text-sm text-ink-2">{t("loginBody")}</p>
        </div>
        <div>
          <label className="label" htmlFor="email">
            {t("email")}
          </label>
          <input id="email" type="email" dir="ltr" required autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">
            {t("password")}
          </label>
          <input
            id="password"
            type="password"
            dir="ltr"
            required={firebaseEnabled}
            autoComplete="current-password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {err && <p className="rounded-xl bg-jt-50 p-2.5 text-sm font-semibold text-jt-700">{err}</p>}
        <button disabled={busy} className="btn btn-primary w-full !py-3">
          {t("login")}
        </button>
        {!firebaseEnabled && <p className="text-xs text-ink-3">{t("demoMode")}</p>}
      </form>
    </div>
  );
}
