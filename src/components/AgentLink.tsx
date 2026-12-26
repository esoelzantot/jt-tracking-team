"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { hasRole } from "@/lib/access";
import { useStore } from "@/lib/store";

/** Link to an agent's page, or plain text for viewers, who can't open it. */
export function AgentLink({ agentId, className, children }: { agentId: string } & Pick<ComponentProps<"span">, "className" | "children">) {
  const { role } = useStore();
  if (!hasRole(role, "member")) return <span className={className}>{children}</span>;
  return (
    <Link href={`/agents/${encodeURIComponent(agentId)}`} className={className}>
      {children}
    </Link>
  );
}
