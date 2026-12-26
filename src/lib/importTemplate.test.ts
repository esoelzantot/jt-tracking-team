import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseWorkbook } from "./importExcel";
import { buildImportTemplate } from "./importTemplate";
import type { Dataset } from "./types";

/** Opens the template, types rows under the headers of both sheets, and saves it. */
async function filled(clients: unknown[][], branches: unknown[][]): Promise<ArrayBuffer> {
  const wb = XLSX.read(await buildImportTemplate(), { type: "array" });
  XLSX.utils.sheet_add_aoa(wb.Sheets["VIP Customers"], clients, { origin: "A2" });
  XLSX.utils.sheet_add_aoa(wb.Sheets["Branches"], branches, { origin: "A2" });
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

describe("import template", () => {
  it("imports nothing while it is empty, so the examples never become data", async () => {
    expect(parseWorkbook(await buildImportTemplate()).dataset).toEqual({ clients: [], agents: [], branches: [] });
  });

  it("puts every filled column in the right field", async () => {
    const { dataset, warnings } = parseWorkbook(await filled([["Shop", "J0000000001", "Main"]], [["North", "Main", 120, 8, "Omar", "01000001"]]));
    expect(dataset.clients).toMatchObject([{ code: "J0000000001", name: "Shop", branchId: "main", agentId: "01000001" }]);
    expect(dataset.branches).toMatchObject([{ name: "Main", area: "North", avgShipmentsPerDay: 120, totalCustomers: 8, agentIds: ["01000001"] }]);
    expect(dataset.agents).toMatchObject([{ id: "01000001", name: "Omar" }]);
    expect(warnings).toEqual([]);
  });

  it("adds clients to a branch that is already in the dashboard with the Branches sheet left empty", async () => {
    const existing: Dataset = {
      agents: [{ id: "1", name: "Omar", gender: "male", status: "active", coverAgentId: null }],
      branches: [{ id: "main", name: "Main", area: "North", avgShipmentsPerDay: 5, totalCustomers: 5, agentIds: ["1"] }],
      clients: [],
    };
    const { dataset, warnings } = parseWorkbook(await filled([["Shop", "J0000000001", "Main"]], []), existing);
    expect(dataset.clients).toMatchObject([{ branchId: "main", agentId: "1" }]);
    expect(dataset.branches).toMatchObject([{ area: "North", agentIds: ["1"] }]);
    expect(warnings).toEqual([]);
  });

  it("stores codes and IDs as text, so Excel keeps leading zeros", async () => {
    const { default: ExcelJS } = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildImportTemplate());
    expect(wb.getWorksheet("VIP Customers")!.getColumn(2).numFmt).toBe("@");
    expect(wb.getWorksheet("Branches")!.getColumn(6).numFmt).toBe("@");
  });
});
