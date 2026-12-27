"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { Picker } from "@/components/Picker";
import { useI18n } from "@/lib/i18n";
import type { Assignee } from "@/lib/seized";
import { cn, fmt } from "@/lib/utils";

/** A member an admin can give cases to, with how many open cases they already have. */
export interface Candidate extends Assignee {
  openCases: number;
}

/** Admins only: gives the case to a member as soon as one is chosen. */
export function AssignPicker({
  candidates,
  assigneeId,
  assigneeName,
  onAssign,
  busy,
  size,
  className,
}: {
  /** null while the members are loading. */
  candidates: Candidate[] | null;
  assigneeId?: string | null;
  assigneeName: string | null;
  onAssign: (to: Assignee) => void;
  busy: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t, lang } = useI18n();
  if (candidates && !candidates.length)
    return (
      <Link href="/dashboard" className={cn("btn btn-soft", className)}>
        <UserPlus className="size-4" />
        {t("sz_no_members")}
      </Link>
    );
  return (
    <Picker
      value={assigneeId ?? null}
      onChange={(id) => {
        const to = candidates?.find((c) => c.uid === id);
        if (to && to.uid !== assigneeId) onAssign({ uid: to.uid, name: to.name });
      }}
      options={(candidates ?? []).map((c) => ({ value: c.uid, label: c.name, hint: `${t("sz_open_cases")} ${fmt(c.openCases, lang)}` }))}
      // Someone who is no longer an active member isn't among the options, but still has the case.
      placeholder={assigneeName ?? t("sz_assign_to")}
      searchPlaceholder={t("sz_find_member")}
      ariaLabel={t("sz_assign_to")}
      size={size}
      disabled={busy || !candidates}
      className={className}
    />
  );
}
