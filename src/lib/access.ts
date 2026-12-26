import type { Agent, Branch, Client, Collection, Dataset } from "./types";

/**
 * viewer = not signed in (search only), member = signed-in agent (search, agents, branches),
 * admin = also the dashboard. The real enforcement is in firestore.rules.
 */
export type Role = "viewer" | "member" | "admin";

const RANK: Record<Role, number> = { viewer: 0, member: 1, admin: 2 };
export const hasRole = (role: Role, need: Role) => RANK[role] >= RANK[need];

/** The only fields anyone can read without signing in. Keep in step with firestore.rules. */
export const PUBLIC_FIELDS = {
  clients: ["name", "code", "branchId", "agentId", "supportAgentId"],
  agents: ["name", "gender", "hijab", "status", "coverAgentId"],
  branches: ["name", "area", "agentIds"],
} as const satisfies { [C in Collection]: readonly (keyof Dataset[C][number])[] };

/** The public copy of a record: allowed fields only, without the id (it is the document id). */
export function toPublic(col: Collection, item: object): Record<string, unknown> {
  const src = item as Record<string, unknown>;
  return Object.fromEntries(PUBLIC_FIELDS[col].filter((k) => src[k] !== undefined).map((k) => [k, src[k]]));
}

/** Rebuilds a record from its public copy, with neutral values for the fields a viewer can't see. */
export function fromPublic(col: Collection, id: string, data: object): Client | Agent | Branch {
  const base = col === "branches" ? { avgShipmentsPerDay: 0, totalCustomers: 0, agentIds: [] } : {};
  return { ...base, ...toPublic(col, data), id } as Client | Agent | Branch;
}

export function publicDataset(d: Dataset): Dataset {
  return {
    clients: d.clients.map((x) => fromPublic("clients", x.id, x) as Client),
    agents: d.agents.map((x) => fromPublic("agents", x.id, x) as Agent),
    branches: d.branches.map((x) => fromPublic("branches", x.id, x) as Branch),
  };
}

/** Same content, whatever the key order. */
export function sameRecord(a: object, b: object) {
  const key = (o: object) => JSON.stringify(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1)));
  return key(a) === key(b);
}
