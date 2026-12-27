"use client";

import { LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { hasRole, type Role } from "@/lib/access";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { PageSkeleton } from "./loading/PageSkeleton";
import { Login } from "./Login";
import { EmptyState } from "./ui";

/** Shows the page, once its data is here, only to people with the needed role; others get the sign-in form or an explanation. */
export function Gate({ need, children }: { need: Role; children: ReactNode }) {
  const { t } = useI18n();
  const path = usePathname();
  const { authReady, loading, user, role, repo } = useStore();
  const allowed = hasRole(role, need);

  // One loading screen for both waits (who is this, then their data), so it doesn't start over in between.
  if (!authReady || (allowed && loading)) return <PageSkeleton path={path} />;
  if (allowed) return children;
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
