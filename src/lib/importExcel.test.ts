import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseWorkbook } from "./importExcel";
import type { Agent, Branch, Client, Dataset } from "./types";

type BranchRow = [branch: string, agent: string | null, id: string | number | null];

function workbook(branches: BranchRow[], clients: [name: string, code: string, branch: string][]): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Client Name", "Client Code", "Branch"], ...clients]), "Customers");
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Area", "Branch", "Average shipment per day", "Total Customers", "Agent", "ID"],
      ...branches.map(([b, a, id]) => ["North", b, 50, 5, a, id]),
    ]),
    "Branches",
  );
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

const agent = (id: string, name: string, extra: Partial<Agent> = {}): Agent => ({ id, name, gender: "male", status: "active", coverAgentId: null, ...extra });
const branch = (name: string, agentIds: string[], extra: Partial<Branch> = {}): Branch => ({ id: name.toLowerCase(), name, area: "North", avgShipmentsPerDay: 1, totalCustomers: 1, agentIds, ...extra });
const client = (code: string, agentId: string | null, extra: Partial<Client> = {}): Client => ({ id: code, code, name: code, branchId: "main", agentId, supportAgentId: null, ...extra });

const branchOf = (d: Dataset, id = "main") => d.branches.find((b) => b.id === id)!;
const agentIdOf = (d: Dataset, code: string) => d.clients.find((c) => c.id === code)!.agentId;

describe("branch agents on re-import", () => {
  const file = workbook([["Main", "Omar", 1]], [["New", "J2", "Main"]]);

  it("keeps agents edited in the dashboard, refreshes the stats, and says so", () => {
    const existing: Dataset = { agents: [agent("1", "Omar"), agent("2", "Ali")], branches: [branch("Main", ["2"], { sheetAgentIds: ["1"] })], clients: [] };
    const { dataset, warnings } = parseWorkbook(file, existing);
    expect(branchOf(dataset)).toMatchObject({ agentIds: ["2"], sheetAgentIds: ["1"], avgShipmentsPerDay: 50 });
    expect(agentIdOf(dataset, "J2")).toBe("2");
    expect(warnings.join()).toContain("Main");
  });

  it("follows the sheet when the dashboard did not touch the branch", () => {
    const existing: Dataset = { agents: [agent("2", "Ali")], branches: [branch("Main", ["2"], { sheetAgentIds: ["2"] })], clients: [] };
    expect(branchOf(parseWorkbook(file, existing).dataset).agentIds).toEqual(["1"]);
  });

  it("keeps the dashboard's agents for branches imported before the sheet's agents were recorded", () => {
    const existing: Dataset = { agents: [agent("1", "Omar"), agent("2", "Ali")], branches: [branch("Main", ["1", "2"])], clients: [] };
    expect(branchOf(parseWorkbook(file, existing).dataset).agentIds).toEqual(["1", "2"]);
  });

  it("does not blank a branch that is missing from the branches sheet", () => {
    const f = workbook([["Main", "Omar", 1]], [["New", "J2", "Side"]]);
    const existing: Dataset = { agents: [agent("2", "Ali")], branches: [branch("Side", ["2"], { avgShipmentsPerDay: 9 })], clients: [] };
    const { dataset } = parseWorkbook(f, existing);
    expect(branchOf(dataset, "side")).toMatchObject({ area: "North", avgShipmentsPerDay: 9, agentIds: ["2"] });
    expect(agentIdOf(dataset, "J2")).toBe("2");
  });

  it("takes the sheet's agents in replace mode", () => {
    const existing: Dataset = { agents: [agent("2", "Ali")], branches: [branch("Main", ["2"], { sheetAgentIds: ["1"] })], clients: [] };
    expect(branchOf(parseWorkbook(file, existing, "replace").dataset).agentIds).toEqual(["1"]);
  });
});

describe("agents whose ID is missing in the sheet", () => {
  const file = workbook([["Main", "Omar", null]], [["Old", "J1", "Main"], ["New", "J2", "Main"]]);

  it("creates a temporary ID the first time", () => {
    const { dataset } = parseWorkbook(file);
    expect(dataset.agents).toMatchObject([{ id: "TMP-omar", tempId: true }]);
    expect(agentIdOf(dataset, "J2")).toBe("TMP-omar");
  });

  it("does not bring the temporary agent back once it has a real ID, even if renamed", () => {
    const existing: Dataset = {
      agents: [agent("777", "Omar Hassan", { formerIds: ["TMP-omar"], phone: "0100" })],
      branches: [branch("Main", ["777"], { sheetAgentIds: ["TMP-omar"] })],
      clients: [client("J1", "777")],
    };
    const { dataset } = parseWorkbook(file, existing);
    expect(dataset.agents).toMatchObject([{ id: "777", name: "Omar Hassan", phone: "0100", formerIds: ["TMP-omar"] }]);
    expect(branchOf(dataset).agentIds).toEqual(["777"]);
    expect(agentIdOf(dataset, "J2")).toBe("777");
  });

  it("recognises agents fixed before former IDs were recorded, by name", () => {
    const existing: Dataset = { agents: [agent("777", "Omar")], branches: [branch("Main", ["777"])], clients: [] };
    const { dataset } = parseWorkbook(file, existing);
    expect(dataset.agents.map((a) => a.id)).toEqual(["777"]);
    expect(agentIdOf(dataset, "J2")).toBe("777");
  });

  it("does not guess between two agents with the same name", () => {
    const existing: Dataset = { agents: [agent("7", "Omar"), agent("8", "Omar")], branches: [], clients: [] };
    expect(parseWorkbook(file, existing).dataset.agents.map((a) => a.id)).toEqual(["TMP-omar"]);
  });

  it("moves everything to the real ID when the sheet is fixed instead", () => {
    const f = workbook([["Main", "Omar", 777]], [["Old", "J1", "Main"], ["New", "J2", "Main"]]);
    const existing: Dataset = {
      agents: [agent("TMP-omar", "Omar", { tempId: true, status: "leave", phone: "0100" }), agent("5", "Ali", { coverAgentId: "TMP-omar" })],
      branches: [branch("Main", ["TMP-omar", "5"])],
      clients: [client("J1", "TMP-omar", { supportAgentId: "TMP-omar" })],
    };
    const { dataset, warnings } = parseWorkbook(f, existing);
    const omar = dataset.agents.find((a) => a.id === "777")!;
    expect(omar).toMatchObject({ status: "leave", phone: "0100", formerIds: ["TMP-omar"] });
    expect(omar.tempId).toBeUndefined();
    expect(branchOf(dataset).agentIds).toEqual(["777", "5"]);
    expect(dataset.clients[0]).toMatchObject({ agentId: "777", supportAgentId: "777" });
    expect(warnings.join()).toContain("TMP-omar");
  });
});
