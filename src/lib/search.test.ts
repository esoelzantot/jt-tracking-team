import { describe, expect, it } from "vitest";
import { searchAgents } from "./search";
import type { Agent } from "./types";

const agent = (id: string, name: string): Agent => ({ id, name, gender: "male", status: "active", coverAgentId: null });
const agents = [agent("01000001", "Omar Sample Hassan"), agent("2000002", "أحمد تجربة"), agent("TMP-ali-test", "Ali Test")];
const found = (q: string) => searchAgents(agents, q).map((a) => a.id);

describe("searchAgents", () => {
  it("returns everyone for an empty search", () => {
    expect(found("  ")).toHaveLength(3);
  });

  it("finds part of a name in any letter case", () => {
    expect(found("SAMP")).toEqual(["01000001"]);
  });

  it("finds a name when a middle name is left out", () => {
    expect(found("omar hassan")).toEqual(["01000001"]);
  });

  it("ignores Arabic letter variants", () => {
    expect(found("احمد تجربه")).toEqual(["2000002"]);
  });

  it("finds an ID, including one copied with its # and a temporary one", () => {
    expect(found("00002")).toEqual(["2000002"]);
    expect(found("#0100")).toEqual(["01000001"]);
    expect(found("tmp")).toEqual(["TMP-ali-test"]);
  });

  it("returns nobody when nothing matches", () => {
    expect(found("omar test")).toEqual([]);
  });
});
