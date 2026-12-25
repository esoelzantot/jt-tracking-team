import type { Anchor, Borders, Cell, Fill, Worksheet } from "exceljs";
import type { AgentStatus, Client, Dataset } from "./types";

const RED = "FFE3222B";
const RED_DARK = "FFA50F17";
const RED_SOFT = "FFFFF1F1";
const INK = "FF1B1B1F";
const INK_2 = "FF44444E";
const LINE = "FFE4E2E6";
const ZEBRA = "FFFAF9F8";
const WHITE = "FFFFFFFF";
/** Formal, clear in Arabic and Latin, and present on Windows, macOS and Office, so the file looks the same everywhere. */
const FONT = "Arial";

const SUMMARY = "ملخص الإيجنتس";
const DETAILS = "الفروع والعملاء";

const STATUS: Record<AgentStatus, { label: string; color: string }> = {
  active: { label: "متاح", color: "FF12805A" },
  leave: { label: "إجازة", color: "FFB26A00" },
  off: { label: "غير متاح", color: INK_2 },
};

const fill = (argb: string): Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const hair: Partial<Borders> = { bottom: { style: "thin", color: { argb: LINE } } };

/** Agent IDs are numbers in the team's own sheet; temporary IDs stay text. */
const idValue = (id: string) => (/^\d{1,15}$/.test(id) ? Number(id) : id);

/** Direction from the first letter, so "best solution 2" or "(name)" aren't reordered inside an RTL sheet. */
const isLtr = (text: string) => /^[^\p{L}]*\p{Script=Latin}/u.test(text);

function style(
  cell: Cell,
  o: { size?: number; bold?: boolean; color?: string; bg?: string; h?: "right" | "left" | "center"; wrap?: boolean; ltr?: boolean; border?: Partial<Borders> },
) {
  cell.font = { name: FONT, size: o.size ?? 12, bold: o.bold ?? false, color: { argb: o.color ?? INK } };
  cell.alignment = {
    vertical: "middle",
    horizontal: o.h ?? "right",
    indent: o.h && o.h !== "right" ? 0 : 1,
    wrapText: o.wrap ?? false,
    readingOrder: o.ltr ? "ltr" : "rtl",
  };
  if (o.bg) cell.fill = fill(o.bg);
  if (o.border) cell.border = o.border;
}

/** Red strip, title, subtitle and logo shared by both sheets. Returns the next free row. */
function banner(ws: Worksheet, lastCol: number, title: string, subtitle: string, logoId?: number) {
  ws.getRow(1).height = 7;
  for (let c = 1; c <= lastCol + 1; c++) ws.getCell(1, c).fill = fill(RED);
  ws.getRow(2).height = 10;
  ws.getRow(3).height = 32;
  ws.getRow(4).height = 20;
  ws.getRow(5).height = 12;
  ws.getCell(3, 2).value = title;
  style(ws.getCell(3, 2), { size: 22, bold: true });
  ws.getCell(4, 2).value = subtitle;
  style(ws.getCell(4, 2), { size: 12, color: INK_2 });
  if (logoId !== undefined) {
    // Column positions count from the right in an RTL sheet; push the logo to the far (left) edge.
    const colPx = (ws.getColumn(lastCol).width ?? 10) * 7 + 5;
    // Native offsets are in EMU (9525 per pixel); ExcelJS's fractional columns misplace images in wide columns.
    const tl = { nativeCol: lastCol - 1, nativeColOff: Math.max(0, Math.round(colPx - 162)) * 9525, nativeRow: 2, nativeRowOff: 6 * 9525 };
    ws.addImage(logoId, { tl: tl as unknown as Anchor, ext: { width: 156, height: 36 }, editAs: "oneCell" });
  }
  return 6;
}

function printSetup(ws: Worksheet, titleRows: string) {
  ws.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    printTitlesRow: titleRows,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 },
  };
  ws.headerFooter.oddFooter = "&C&9&P / &N";
}

/** Builds the styled agents workbook: a summary sheet plus every agent's branches and clients. */
export async function buildAgentsWorkbook(data: Dataset, opts: { logo?: ArrayBuffer; now?: Date } = {}): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const now = opts.now ?? new Date();
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tracking Hub";
  wb.created = now;
  const logoId = opts.logo ? wb.addImage({ buffer: opts.logo, extension: "png" }) : undefined;

  const branchById = new Map(data.branches.map((b) => [b.id, b]));
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const agents = [...data.agents].sort(byName).map((agent) => {
    const clients = data.clients.filter((c) => c.agentId === agent.id).sort(byName);
    const held = data.branches.filter((b) => b.agentIds.includes(agent.id)).sort(byName);
    // Branches the agent holds, then any other branch their clients come from.
    const groups: { name: string; area: string; clients: Client[] }[] = held.map((b) => ({
      name: b.name,
      area: b.area,
      clients: clients.filter((c) => c.branchId === b.id),
    }));
    const heldIds = new Set(held.map((b) => b.id));
    const others = new Map<string, Client[]>();
    for (const c of clients) {
      const key = c.branchId ?? "";
      if (!heldIds.has(key)) others.set(key, [...(others.get(key) ?? []), c]);
    }
    for (const [id, list] of others) {
      const b = branchById.get(id);
      groups.push({ name: b?.name ?? "بدون فرع", area: b?.area ?? "", clients: list });
    }
    return { agent, clients, held, groups };
  });

  const date = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(now);
  const known = new Set(data.agents.map((a) => a.id));
  const unassigned = data.clients.filter((c) => !c.agentId || !known.has(c.agentId)).length;

  // Both sheets exist up front so the summary can link into the details.
  const ws = wb.addWorksheet(SUMMARY, { properties: { tabColor: { argb: RED } } });
  const wd = wb.addWorksheet(DETAILS, { properties: { tabColor: { argb: RED_DARK } } });

  // ================================================================ details
  wd.columns = [{ width: 2 }, { width: 32 }, { width: 20 }, { width: 7 }, { width: 46 }, { width: 24 }, { width: 2 }];
  wd.properties.outlineProperties = { summaryBelow: false, summaryRight: false };
  let r = banner(wd, 6, "الفروع والعملاء لكل إيجنت", `تاريخ التقرير: ${date}`, logoId);
  const detailHead = r;
  ["الفرع", "المنطقة", "م", "اسم العميل", "كود العميل"].forEach((h, i) => {
    const cell = wd.getCell(r, i + 2);
    cell.value = h;
    style(cell, { bold: true, size: 13, color: INK_2, h: i === 2 ? "center" : "right", border: { bottom: { style: "medium", color: { argb: RED } } } });
  });
  wd.getRow(r).height = 24;
  wd.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: r, topLeftCell: `A${r + 1}` }];
  r++;

  const anchor = new Map<string, number>();
  for (const { agent, clients, held, groups } of agents) {
    wd.getRow(r).height = 10;
    r++;
    anchor.set(agent.id, r);

    // agent band
    wd.getRow(r).height = 30;
    wd.mergeCells(r, 4, r, 5);
    wd.getCell(r, 2).value = agent.name;
    wd.getCell(r, 3).value = idValue(agent.id);
    wd.getCell(r, 3).numFmt = "0";
    wd.getCell(r, 4).value = `عدد الفروع: ${held.length}     |     عدد العملاء: ${clients.length}`;
    wd.getCell(r, 6).value = STATUS[agent.status].label;
    for (let c = 2; c <= 6; c++) {
      style(wd.getCell(r, c), { bold: true, size: c === 2 ? 14 : 13, color: WHITE, bg: RED, ltr: c === 3 || (c === 2 && isLtr(agent.name)), h: c === 6 ? "center" : "right", wrap: false });
    }
    wd.getCell(r, 2).alignment = { ...wd.getCell(r, 2).alignment, shrinkToFit: true };
    r++;

    let n = 0;
    if (!groups.length) groups.push({ name: "لا توجد فروع", area: "", clients: [] });
    groups.forEach((g, gi) => {
      const start = r;
      const bg = gi % 2 ? ZEBRA : WHITE;
      const rows: (Client | null)[] = g.clients.length ? g.clients : [null];
      rows.forEach((c, i) => {
        const row = wd.getRow(r);
        row.height = 23;
        row.outlineLevel = 1;
        const lastOfGroup = i === rows.length - 1;
        const border: Partial<Borders> = lastOfGroup ? { bottom: { style: "thin", color: { argb: "FFC9C6CC" } } } : hair;
        if (c) {
          wd.getCell(r, 4).value = ++n;
          wd.getCell(r, 5).value = c.name || "—";
          wd.getCell(r, 6).value = c.code;
        } else {
          wd.getCell(r, 5).value = "لا يوجد عملاء";
        }
        style(wd.getCell(r, 4), { size: 11, color: INK_2, bg, h: "center", border });
        style(wd.getCell(r, 5), { bg, border, color: c ? INK : INK_2, ltr: !!c && isLtr(c.name) });
        style(wd.getCell(r, 6), { bg, border, ltr: true });
        style(wd.getCell(r, 2), { bold: true, color: RED_DARK, bg: RED_SOFT, ltr: isLtr(g.name), border });
        style(wd.getCell(r, 3), { size: 11, color: INK_2, bg: RED_SOFT, ltr: isLtr(g.area), border });
        r++;
      });
      wd.getCell(start, 2).value = g.name;
      wd.getCell(start, 3).value = g.area || "—";
      if (r - 1 > start) {
        wd.mergeCells(start, 2, r - 1, 2);
        wd.mergeCells(start, 3, r - 1, 3);
        // Keep the branch name in view at the top of long lists.
        for (const c of [2, 3]) wd.getCell(start, c).alignment = { ...wd.getCell(start, c).alignment, vertical: "top" };
      }
    });
  }
  printSetup(wd, `${detailHead}:${detailHead}`);

  // ================================================================ summary
  ws.columns = [{ width: 2 }, { width: 6 }, { width: 38 }, { width: 14 }, { width: 22 }, { width: 13 }, { width: 14 }, { width: 15 }, { width: 74 }, { width: 2 }];
  r = banner(ws, 9, "تقرير الإيجنتس", `J&T Express  ·  Tracking Team  ·  تاريخ التقرير: ${date}`, logoId);

  // key figures
  const heldBranches = new Set(agents.flatMap((a) => a.held.map((b) => b.id))).size;
  // Three tiles of similar width: [first column, last column, value, label]
  const figures: [number, number, number, string][] = [
    [3, 3, agents.length, "إيجنت"],
    [4, 5, heldBranches, "فرع"],
    [6, 8, data.clients.length - unassigned, "عميل"],
  ];
  ws.getRow(r).height = 36;
  ws.getRow(r + 1).height = 20;
  const gap = { style: "thick", color: { argb: WHITE } } as const;
  for (const [from, to, value, label] of figures) {
    for (let c = from; c <= to; c++) {
      const sides: Partial<Borders> = { ...(c === from ? { left: gap } : {}), ...(c === to ? { right: gap } : {}) };
      style(ws.getCell(r, c), { size: 22, bold: true, color: RED, h: "center", bg: RED_SOFT, border: sides });
      style(ws.getCell(r + 1, c), { size: 13, bold: true, color: INK_2, h: "center", bg: RED_SOFT, border: { ...sides, bottom: { style: "medium", color: { argb: RED } } } });
    }
    ws.getCell(r, from).value = value;
    ws.getCell(r + 1, from).value = label;
    if (to > from) {
      ws.mergeCells(r, from, r, to);
      ws.mergeCells(r + 1, from, r + 1, to);
    }
  }
  if (unassigned) {
    ws.getCell(r, 9).value = `ملحوظة: ${unassigned} عميل بدون أكونت مانجر غير مدرجين في التقرير.`;
    style(ws.getCell(r, 9), { size: 12, color: INK_2, wrap: true });
  }
  r += 2;
  ws.getRow(r).height = 14;
  r++;

  const head = r;
  ["م", "اسم الإيجنت", "الكود", "المنطقة", "الحالة", "عدد الفروع", "عدد العملاء", "الفروع"].forEach((h, i) => {
    const cell = ws.getCell(r, i + 2);
    cell.value = h;
    style(cell, { size: 13, bold: true, color: WHITE, bg: RED, h: [0, 4, 5, 6].includes(i) ? "center" : "right" });
  });
  ws.getRow(r).height = 28;
  r++;

  agents.forEach(({ agent, clients, held }, i) => {
    const bg = i % 2 ? ZEBRA : WHITE;
    // Three branches per line keeps the row compact; height is set because Excel won't auto-fit it.
    const lines: string[] = [];
    for (let k = 0; k < held.length; k += 3) lines.push(held.slice(k, k + 3).map((b) => b.name).join("  •  "));
    ws.getRow(r).height = Math.max(28, lines.length * 18 + 10);

    const values = [i + 1, null, idValue(agent.id), agent.area || "—", STATUS[agent.status].label, held.length, clients.length, lines.join("\n") || "—"];
    values.forEach((v, k) => {
      const cell = ws.getCell(r, k + 2);
      if (v !== null) cell.value = v;
      style(cell, {
        bg,
        border: hair,
        bold: k === 5 || k === 6 || k === 4,
        size: k === 7 || k === 0 ? 11 : k === 4 ? 13 : 12,
        color: k === 4 ? STATUS[agent.status].color : k === 0 ? INK_2 : INK,
        h: [0, 4, 5, 6].includes(k) ? "center" : "right",
        ltr: k === 2 || k === 3 || k === 7,
        wrap: k === 7,
      });
    });
    ws.getCell(r, 4).numFmt = "0";
    // the name jumps to this agent's block in the details sheet
    const name = ws.getCell(r, 3);
    name.value = { text: agent.name, hyperlink: `#'${DETAILS}'!B${anchor.get(agent.id)}`, tooltip: "عرض فروع وعملاء الإيجنت" };
    style(name, { bold: true, color: RED_DARK, bg, border: hair, ltr: isLtr(agent.name) });
    name.alignment = { ...name.alignment, shrinkToFit: true };
    r++;
  });
  ws.autoFilter = { from: { row: head, column: 2 }, to: { row: Math.max(head, r - 1), column: 9 } };
  ws.views = [{ rightToLeft: true, showGridLines: false, state: "frozen", ySplit: head, topLeftCell: `A${head + 1}` }];
  printSetup(ws, `${head}:${head}`);

  return (await wb.xlsx.writeBuffer()) as unknown as ArrayBuffer;
}

/** Builds the workbook and hands it to the browser as a download. */
export async function downloadAgentsWorkbook(data: Dataset) {
  // The report is still useful without the logo, so a failed fetch doesn't stop the export.
  const logo = await fetch("/brand/logo-wordmark.png")
    .then((res) => (res.ok ? res.arrayBuffer() : undefined))
    .catch(() => undefined);
  const now = new Date();
  const buffer = await buildAgentsWorkbook(data, { logo, now });
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `agents-report-${now.toLocaleDateString("en-CA")}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
