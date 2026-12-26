import { describe, expect, it } from "vitest";
import { hasRole, publicDataset, sameRecord, toPublic } from "@/lib/access";
import type { Dataset } from "@/lib/types";
import { resolveOwnership } from "@/lib/utils";

const data: Dataset = {
  clients: [{ id: "J1", code: "J1", name: "Shop", branchId: "b", agentId: "1", supportAgentId: null, notes: "private note" }],
  agents: [
    { id: "1", name: "Aya", gender: "female", status: "leave", coverAgentId: "2", phone: "0100", email: "aya@example.com" },
    { id: "2", name: "Omar", gender: "male", status: "active", coverAgentId: null, phone: "0111" },
  ],
  branches: [{ id: "b", name: "Giza", area: "GZ", avgShipmentsPerDay: 900, totalCustomers: 50, agentIds: ["1"] }],
};

describe("public copy", () => {
  it("leaves out phones, emails, notes and branch volumes", () => {
    const text = JSON.stringify(publicDataset(data));
    for (const secret of ["0100", "0111", "aya@example.com", "private note", "900"]) expect(text).not.toContain(secret);
  });

  it("still finds who is handling a client", () => {
    const pub = publicDataset(data);
    expect(resolveOwnership(pub.clients[0], pub).current?.id).toBe("2");
  });

  it("drops fields it doesn't know and undefined values", () => {
    expect(toPublic("agents", { id: "1", name: "Aya", hijab: undefined, salary: 1 })).toEqual({ name: "Aya" });
  });
});

it("compares records whatever the key order", () => {
  expect(sameRecord({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
  expect(sameRecord({ a: 1 }, { a: 2 })).toBe(false);
});

it("ranks roles", () => {
  expect(hasRole("viewer", "member")).toBe(false);
  expect(hasRole("member", "member")).toBe(true);
  expect(hasRole("member", "admin")).toBe(false);
  expect(hasRole("admin", "member")).toBe(true);
});
