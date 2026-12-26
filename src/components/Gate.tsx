"use client";

import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { hasRole, type Role } from "@/lib/access";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Login } from "./Login";
import { EmptyState } from "./ui";

/** Shows the page only to people with the needed role; others get the sign-in form or an explanation. */
export function Gate({ need, children }: { need: Role; children: ReactNode }) {
  const { t } = useI18n();
  const { authReady, user, role, repo } = useStore();

  if (!authReady) return <div className="card h-96 animate-pulse" />;
  if (hasRole(role, need)) return children;
  if (!user) return <Login />;
  return (
    <EmptyState
      title={user.roleError ? t("roleCheckFailed") : t("noAccessTitle")}
      body={user.roleError ? t("roleCheckFailedBody") : role === "member" ? t("adminsOnly") : t("noAccessBody")}
      action={
        <button onClick={() => repo.signOut()} className="btn btn-soft mt-2">
          <LogOut className="size-4" />
          {t("logout")}
        </button>
      }
    />
  );
}
