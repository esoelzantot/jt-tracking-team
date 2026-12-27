"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getRepo, type Repo, type SessionUser } from "./repo";
import { type Role } from "./access";
import type { Agent, Branch, Client, Dataset } from "./types";

interface Store extends Dataset {
  loading: boolean;
  error: string | null;
  user: SessionUser | null;
  /** What this visitor may see; "viewer" when not signed in. */
  role: Role;
  authReady: boolean;
  repo: Repo;
  agentById: Map<string, Agent>;
  branchById: Map<string, Branch>;
  clientsByAgent: Map<string, Client[]>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => getRepo(), []);
  const [data, setData] = useState<Dataset>({ clients: [], agents: [], branches: [] });
  /** Whose data we have. Signing in or out counts as loading again from that very moment. */
  const [loadedFor, setLoadedFor] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const role: Role = user?.role ?? "viewer";
  const loading = !authReady || loadedFor !== role;

  useEffect(
    () =>
      repo.onAuth((u) => {
        setUser(u);
        setAuthReady(true);
      }),
    [repo],
  );
  // Wait for the role: it decides which copy of the data to read.
  useEffect(() => {
    if (!authReady) return;
    setLoadedFor(null);
    setError(null);
    return repo.subscribe(
      role,
      (d) => {
        setData(d);
        setLoadedFor(role);
      },
      (e) => {
        setData({ clients: [], agents: [], branches: [] });
        setError(e.message);
        setLoadedFor(role);
      },
    );
  }, [repo, authReady, role]);

  const value = useMemo<Store>(() => {
    const agentById = new Map(data.agents.map((a) => [a.id, a]));
    const branchById = new Map(data.branches.map((b) => [b.id, b]));
    const clientsByAgent = new Map<string, Client[]>();
    for (const c of data.clients) {
      for (const id of new Set([c.agentId, c.supportAgentId])) {
        if (!id) continue;
        if (!clientsByAgent.has(id)) clientsByAgent.set(id, []);
        clientsByAgent.get(id)!.push(c);
      }
    }
    return { ...data, loading, error, user, role, authReady, repo, agentById, branchById, clientsByAgent };
  }, [data, loading, error, user, role, authReady, repo]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}
