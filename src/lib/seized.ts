import { normalize } from "./utils";

/** What happened. Values are stored; labels are in i18n under `sz_scn_*`. */
export const SCENARIOS = ["returned", "unpaid", "swapped", "courier"] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const CASE_STATUSES = ["pending", "waiting_shipper", "waiting_customer", "solved", "not_solved"] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

/** Who the amount is deducted from. */
export const DEDUCTION_PARTIES = ["shipper", "branch", "none"] as const;
export type DeductionParty = (typeof DEDUCTION_PARTIES)[number];

/** What the branch fills in. */
export interface NewSeizedCase {
  waybill: string;
  /** An earlier shipment already delivered to the same customer, if there is one. */
  secondWaybill: string | null;
  shipperAccount: string | null;
  shipperName: string | null;
  agency: string;
  branch: string;
  scenario: Scenario;
  details: string;
  respondent: string;
}

/** What the member working on the case fills in. */
export interface CaseWork {
  status: CaseStatus;
  /** Contracted shippers are contacted by K Account, the others by Complaints. */
  contracted: boolean | null;
  receiverPhone: string | null;
  shipperComment: string | null;
  receiverComment: string | null;
  amountTaken: number | null;
  codAmount: number | null;
  deductionParty: DeductionParty | null;
}

/** The part of a case anyone can read without signing in. Keep in step with `publicCase` in firestore.rules. */
export interface PublicSeizedCase {
  /** The waybill: one case per shipment, and the first registration wins. */
  id: string;
  waybill: string;
  secondWaybill: string | null;
  shipperAccount: string | null;
  agency: string;
  branch: string;
  scenario: Scenario;
  /** Missing in public copies made before the description was shown to visitors. */
  details?: string;
  submittedAt: number;
  status: CaseStatus;
  assigneeName: string | null;
  closedAt: number | null;
}

/** Page numbers to offer: the first, the last and the ones around the current page; null is a gap. */
export function pageList(page: number, pages: number): (number | null)[] {
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return shown.flatMap((n, i) => {
    const gap = n - (shown[i - 1] ?? 0);
    // A gap of one page is that page, not dots.
    return gap === 2 ? [n - 1, n] : gap > 2 ? [null, n] : [n];
  });
}

/** Viewers get only the public part, so everything else is optional. */
export interface SeizedCase extends PublicSeizedCase, Partial<Omit<NewSeizedCase & CaseWork, keyof PublicSeizedCase>> {
  assigneeId?: string | null;
}

/** The person a case is given to. */
export interface Assignee {
  uid: string;
  name: string;
}

export const PUBLIC_CASE_FIELDS = [
  "waybill",
  "secondWaybill",
  "shipperAccount",
  "agency",
  "branch",
  "scenario",
  "details",
  "submittedAt",
  "status",
  "assigneeName",
  "closedAt",
] as const satisfies (keyof PublicSeizedCase)[];

export function pickPublic(data: object): Record<string, unknown> {
  const src = data as Record<string, unknown>;
  return Object.fromEntries(PUBLIC_CASE_FIELDS.filter((k) => k in src).map((k) => [k, src[k]]));
}

export const EMPTY_WORK: CaseWork = {
  status: "pending",
  contracted: null,
  receiverPhone: null,
  shipperComment: null,
  receiverComment: null,
  amountTaken: null,
  codAmount: null,
  deductionParty: null,
};

/** Solved and not solved are both final: they stop the clock. */
export const isClosed = (s: CaseStatus) => s === "solved" || s === "not_solved";

// ---------------------------------------------------------------- Input clean-up

const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
/** Waybills and account codes as they are stored: no spaces, capital letters, Latin digits. */
export const cleanCode = (s: string) => latinDigits(s).replace(/[\s\u200e\u200f]+/g, "").toUpperCase();
export const cleanDigits = latinDigits;
export const isWaybill = (s: string) => /^JEG\d{12}$/.test(s);
export const isAccount = (s: string) => /^J\d{10}$/.test(s);

// ---------------------------------------------------------------- The 3 working days

const DAY = 86_400_000;
export const SLA_DAYS = 3;
const isWeekend = (t: number) => [5, 6].includes(new Date(t).getDay()); // Friday and Saturday
const nextMidnight = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/** Working days between two moments, as a fraction. Public holidays aren't known, so they count as working days. */
export function workingDays(from: number, to: number) {
  if (to <= from) return 0;
  const weeks = Math.floor((to - from) / (7 * DAY));
  let sum = weeks * 5 * DAY;
  for (let t = from + weeks * 7 * DAY; t < to; ) {
    const end = Math.min(nextMidnight(t), to);
    if (!isWeekend(t)) sum += end - t;
    t = end;
  }
  return sum / DAY;
}

export function dueAt(from: number) {
  let left = SLA_DAYS * DAY;
  for (let t = from; ; t = nextMidnight(t)) {
    if (isWeekend(t)) continue;
    const span = nextMidnight(t) - t;
    if (span >= left) return t + left;
    left -= span;
  }
}

export const STAGES = ["day1", "day2", "day3", "late"] as const;
export type Stage = (typeof STAGES)[number] | "closed";

/** How long an open case has been waiting, in whole working days. The first two are stretches of the road; the others split "late". */
export const PASSED = ["day2", "day3", "passed3", "passed4"] as const;
export type StageFilter = Stage | (typeof PASSED)[number];
export const isLateFilter = (s: StageFilter | null) => s === "late" || s === "passed3" || s === "passed4";
const inStage = ({ stage, used }: Sla, wanted: StageFilter) =>
  wanted === "passed3" ? stage === "late" && used < SLA_DAYS + 1 : wanted === "passed4" ? stage === "late" && used >= SLA_DAYS + 1 : stage === wanted;

export interface Sla {
  stage: Stage;
  /** Working days used, until now or until the case was closed. */
  used: number;
  late: boolean;
}

export function slaOf(c: Pick<SeizedCase, "submittedAt" | "status" | "closedAt">, now: number): Sla {
  const closed = isClosed(c.status);
  const used = workingDays(c.submittedAt, closed ? c.closedAt ?? now : now);
  const late = used > SLA_DAYS;
  return { stage: closed ? "closed" : late ? "late" : STAGES[Math.min(2, Math.floor(used))], used, late };
}

// ---------------------------------------------------------------- Search and filters

export interface CaseFilters {
  q: string;
  stage: StageFilter | null;
  status: CaseStatus | null;
  agency: string | null;
  branch: string | null;
  scenario: Scenario | null;
  /** A member's name, or one of the two special values. */
  assignee: string | null;
  team: "kaccount" | "complaints" | "unset" | null;
  /** yyyy-mm-dd, both ends included. */
  from: string | null;
  to: string | null;
}
export const ASSIGNEE_ME = "@me";
export const ASSIGNEE_NONE = "@none";

export const NO_FILTERS: CaseFilters = {
  q: "",
  stage: null,
  status: null,
  agency: null,
  branch: null,
  scenario: null,
  assignee: null,
  team: null,
  from: null,
  to: null,
};

const localDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};
const searchable = (s: string) => normalize(latinDigits(s));

export interface FilterContext {
  uid: string | null;
  now: number;
  /** Shipper name for an account code, when the client list has it. */
  shipperName: (account: string | null) => string | undefined;
}

/** Builds a test for one case. `skip` leaves one filter out, to count what each of its options would show. */
export function caseMatcher(f: CaseFilters, ctx: FilterContext, skip?: keyof CaseFilters) {
  const on = <K extends keyof CaseFilters>(k: K) => (k === skip ? null : f[k]);
  const q = searchable(on("q") ?? "");
  const [stage, status, agency, branch, scenario, assignee, team] = [
    on("stage"), on("status"), on("agency"), on("branch"), on("scenario"), on("assignee"), on("team"),
  ];
  const from = on("from") ? localDay(f.from!) : -Infinity;
  const to = on("to") ? nextMidnight(localDay(f.to!)) : Infinity;

  return (c: SeizedCase) => {
    if (status && c.status !== status) return false;
    if (agency && c.agency !== agency) return false;
    if (branch && c.branch !== branch) return false;
    if (scenario && c.scenario !== scenario) return false;
    if (c.submittedAt < from || c.submittedAt >= to) return false;
    if (assignee === ASSIGNEE_NONE ? c.assigneeName : assignee === ASSIGNEE_ME ? !ctx.uid || c.assigneeId !== ctx.uid : assignee && c.assigneeName !== assignee)
      return false;
    if (team && (c.contracted == null ? "unset" : c.contracted ? "kaccount" : "complaints") !== team) return false;
    if (stage && !inStage(slaOf(c, ctx.now), stage)) return false;
    if (!q) return true;
    return [
      c.waybill, c.secondWaybill, c.shipperAccount, c.shipperName, ctx.shipperName(c.shipperAccount), c.branch, c.agency,
      c.assigneeName, c.respondent, c.details, c.receiverPhone, c.shipperComment, c.receiverComment,
    ].some((v) => v && searchable(v).includes(q));
  };
}

/** Most urgent first: open cases by age, then closed ones, latest first. */
export function byUrgency(a: SeizedCase, b: SeizedCase) {
  const [ca, cb] = [isClosed(a.status), isClosed(b.status)];
  if (ca !== cb) return ca ? 1 : -1;
  return ca ? (b.closedAt ?? 0) - (a.closedAt ?? 0) : a.submittedAt - b.submittedAt;
}
