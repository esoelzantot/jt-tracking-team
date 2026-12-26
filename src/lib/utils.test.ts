import { describe, expect, it } from "vitest";
import type { Agent, AgentStatus, Client, Dataset } from "./types";
import { coverageOf, resolveOwnership } from "./utils";

const agent = (id: string, status: AgentStatus, coverAgentId: string | null = null): Agent => ({ id, name: id, gender: "male", status, coverAgentId });
const client = (id: string, supportAgentId: string | null): Client => ({ id, code: id, name: id, branchId: null, agentId: "primary", supportAgentId });
const data = (agents: Agent[], clients: Client[]): Dataset => ({ agents, clients, branches: [] });

describe("who handles a client when the account manager is away", () => {
  it("uses the client's own support agent when they are available", () => {
    const c = client("J1", "support");
    const d = data([agent("primary", "leave", "cover"), agent("support", "active"), agent("cover", "active")], [c]);
    expect(resolveOwnership(c, d)).toMatchObject({ reason: "primary-away", current: { id: "support" } });
    expect(coverageOf("primary", d)).toMatchObject({ groups: [{ agent: { id: "support" }, count: 1 }], unavailable: 0 });
  });

  it.each(["leave", "off"] as const)("falls back to the default cover agent when the support agent is %s", (status) => {
    const c = client("J1", "support");
    const d = data([agent("primary", "leave", "cover"), agent("support", status), agent("cover", "active")], [c]);
    expect(resolveOwnership(c, d)).toMatchObject({ reason: "primary-away", current: { id: "cover" }, support: { id: "cover" } });
    expect(coverageOf("primary", d)).toMatchObject({ groups: [{ agent: { id: "cover" }, count: 1 }], uncovered: 0, unavailable: 0 });
  });

  it("shows nobody, and counts the client as unavailable, when support and cover are both away", () => {
    const stuck = client("J1", "support");
    const fine = client("J2", "other");
    const d = data([agent("primary", "leave", "cover"), agent("support", "leave"), agent("cover", "off"), agent("other", "active")], [stuck, fine]);
    expect(resolveOwnership(stuck, d)).toMatchObject({ reason: "nobody", current: null, support: { id: "support" } });
    expect(coverageOf("primary", d).unavailable).toBe(1);
  });

  it("keeps the account manager while they are active", () => {
    const c = client("J1", "support");
    const d = data([agent("primary", "active", "cover"), agent("support", "leave"), agent("cover", "active")], [c]);
    expect(resolveOwnership(c, d)).toMatchObject({ reason: "primary", current: { id: "primary" } });
  });
});
