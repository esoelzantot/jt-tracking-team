import type { Cell, Worksheet } from "exceljs";
import { downloadXlsx } from "./download";

const RED = "FFE3222B";
const RED_SOFT = "FFFFF1F1";
const GREY = "FF6B6B76";
const INK = "FF1B1B1F";
const LINE = "FFE4E2E6";
const WHITE = "FFFFFFFF";
const FONT = "Arial";
/** Rows that get number checks; the importer itself has no limit. */
const CHECKED_ROWS = 2000;

interface Column {
  header: string;
  width: number;
  required: boolean;
  /** Stored as text, so Excel keeps leading zeros in codes and IDs. */
  text?: boolean;
  help: string;
  example: string;
}

/** Headers are the ones `parseWorkbook` looks for. */
const CUSTOMERS: Column[] = [
  { header: "Client Name", width: 38, required: true, help: "اسم العميل.", example: "Example Store" },
  { header: "Client Code", width: 20, required: true, text: true, help: "كود العميل: J وبعده 10 أرقام. الصف اللي من غير كود مش بيتسجل.", example: "J0000000001" },
  { header: "Branch", width: 26, required: true, help: "فرع الاستلام، بنفس الاسم المكتوب في لوحة التحكم أو في شيت Branches.", example: "Example BR" },
];
const BRANCHES: Column[] = [
  { header: "Area", width: 20, required: true, help: "المنطقة.", example: "Example Area" },
  { header: "Branch", width: 26, required: true, help: "اسم الفرع. لو الفرع عليه أكتر من إيجنت، اكتب كل إيجنت زيادة في صف تحته وسيب خانة الفرع فاضية.", example: "Example BR" },
  { header: "Average shipment per day", width: 26, required: false, help: "متوسط الشحنات في اليوم، رقم بس.", example: "120" },
  { header: "Total Customers", width: 18, required: false, help: "إجمالي عملاء الفرع، رقم بس.", example: "35" },
  { header: "Agent", width: 32, required: true, help: "اسم الإيجنت المسؤول. لو سيبتها فاضية الفرع بياخد إيجنت الصف اللي فوقه.", example: "Example Agent" },
  { header: "ID", width: 16, required: true, text: true, help: "ID الإيجنت كامل بالأصفار اللي في الأول. من غيره بيتسجل بـ ID مؤقت.", example: "01234567" },
];

const STEPS = [
  "اكتب العملاء الجداد في شيت VIP Customers، والفروع والإيجنتس في شيت Branches.",
  "لو بتضيف عملاء على فروع موجودة أصلًا في لوحة التحكم، سيب شيت Branches فاضي.",
  "ماتغيّرش أسماء الأعمدة في أول صف، وماتمسحش أي شيت.",
  "ارفع الملف من لوحة التحكم، تبويب استيراد Excel، وراجع المعاينة.",
  "اختار «دمج» عشان الداتا الجديدة تتضاف على الموجودة. «استبدال كل الداتا» بيمسح أي حاجة مش في الملف.",
];

function style(cell: Cell, o: { bold?: boolean; size?: number; color?: string; bg?: string; ltr?: boolean; center?: boolean; border?: boolean } = {}) {
  cell.font = { name: FONT, size: o.size ?? 12, bold: o.bold ?? false, color: { argb: o.color ?? INK } };
  cell.alignment = { vertical: "middle", horizontal: o.center ? "center" : o.ltr ? "left" : "right", wrapText: true, readingOrder: o.ltr ? "ltr" : "rtl" };
  if (o.bg) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: o.bg } };
  if (o.border) cell.border = { bottom: { style: "thin", color: { argb: LINE } } };
}

function dataSheet(ws: Worksheet, columns: Column[]) {
  columns.forEach((c, i) => {
    const column = ws.getColumn(i + 1);
    column.width = c.width;
    column.font = { name: FONT, size: 12 };
    if (c.text) column.numFmt = "@";
    const cell = ws.getCell(1, i + 1);
    cell.value = c.header;
    style(cell, { bold: true, color: WHITE, bg: c.required ? RED : GREY, ltr: true });
  });
  ws.getRow(1).height = 28;
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

function guideSheet(ws: Worksheet) {
  ws.columns = [{ width: 3 }, { width: 28 }, { width: 12 }, { width: 74 }, { width: 20 }];
  ws.views = [{ rightToLeft: true, showGridLines: false }];
  ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  let r = 1;
  const heading = (text: string, size: number) => {
    ws.mergeCells(r, 2, r, 5);
    ws.getCell(r, 2).value = text;
    style(ws.getCell(r, 2), { bold: true, size, color: size > 14 ? RED : INK });
    ws.getRow(r++).height = size * 2;
  };

  heading("طريقة ملء ملف الاستيراد", 18);
  STEPS.forEach((step, i) => {
    ws.mergeCells(r, 2, r, 5);
    ws.getCell(r, 2).value = `${i + 1}. ${step}`;
    style(ws.getCell(r, 2));
    ws.getRow(r++).height = 24;
  });

  for (const [name, columns] of [["VIP Customers", CUSTOMERS], ["Branches", BRANCHES]] as const) {
    r++;
    heading(`شيت ${name}`, 14);
    ["العمود", "مطلوب؟", "يتكتب فيه إيه", "مثال"].forEach((h, i) => {
      ws.getCell(r, i + 2).value = h;
      style(ws.getCell(r, i + 2), { bold: true, bg: RED_SOFT, center: i === 1 });
    });
    ws.getRow(r++).height = 24;
    for (const c of columns) {
      [c.header, c.required ? "أيوه" : "اختياري", c.help, c.example].forEach((v, i) => {
        ws.getCell(r, i + 2).value = v;
        style(ws.getCell(r, i + 2), { bold: i === 0, ltr: i === 0 || i === 3, center: i === 1, border: true });
      });
      ws.getRow(r++).height = c.help.length > 70 ? 38 : 24;
    }
  }
}

/** An empty workbook in the layout `parseWorkbook` reads. Examples live in the guide sheet only, so they are never imported. */
export async function buildImportTemplate(): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tracking Hub";
  guideSheet(wb.addWorksheet("التعليمات", { properties: { tabColor: { argb: GREY } } }));
  dataSheet(wb.addWorksheet("VIP Customers", { properties: { tabColor: { argb: RED } } }), CUSTOMERS);
  const branches = wb.addWorksheet("Branches", { properties: { tabColor: { argb: RED } } });
  dataSheet(branches, BRANCHES);
  // One rule for the whole range: setting it cell by cell would create thousands of blank cells.
  (branches as unknown as { dataValidations: { add(range: string, rule: object): void } }).dataValidations.add(`C2:D${CHECKED_ROWS}`, {
    type: "decimal",
    operator: "greaterThanOrEqual",
    formulae: [0],
    allowBlank: true,
    showErrorMessage: true,
    errorTitle: "رقم بس",
    error: "اكتب رقم من غير حروف.",
  });
  return (await wb.xlsx.writeBuffer()) as unknown as ArrayBuffer;
}

export async function downloadImportTemplate() {
  downloadXlsx(await buildImportTemplate(), "tracking-hub-template.xlsx");
}
