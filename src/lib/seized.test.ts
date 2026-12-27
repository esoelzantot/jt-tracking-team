import { describe, expect, it } from "vitest";
import {
  ASSIGNEE_ME, ASSIGNEE_NONE, byUrgency, caseMatcher, cleanCode, dueAt, isAccount, isWaybill, NO_FILTERS, pageList, slaOf, workingDays,
  type CaseFilters, type SeizedCase,
} from "./seized";

const at = (day: number, h = 10) => new Date(2026, 11, day, h).getTime(); // December 2026: the 24th is a Thursday
const make = (p: Partial<SeizedCase>): SeizedCase => ({
  id: "JEG000000000001", waybill: "JEG000000000001", secondWaybill: null, shipperAccount: null, agency: "Cairo AG",
  branch: "CA-Badr BR", scenario: "returned", submittedAt: at(20), status: "pending", assigneeName: null, closedAt: null, ...p,
});

describe("3 working days", () => {
  it("skips Friday and Saturday", () => {
    expect(workingDays(at(24), at(27))).toBeCloseTo(1);
    expect(dueAt(at(24))).toBe(at(29));
    expect(dueAt(at(20))).toBe(at(23));
  });
  it("starts on Sunday when registered on the weekend", () => {
    expect(workingDays(at(25), at(26, 23))).toBe(0);
    expect(dueAt(at(25))).toBe(new Date(2026, 11, 30).getTime());
  });
  it("counts whole weeks as 5 days", () => {
    expect(workingDays(at(1), at(29))).toBeCloseTo(20);
    expect(workingDays(at(5), at(5))).toBe(0);
  });
  it("agrees with the due date", () => {
    for (let h = 0; h < 24 * 14; h += 5) {
      const from = at(6, h);
      expect(workingDays(from, dueAt(from))).toBeCloseTo(3);
    }
  });
  it("places a case on the track", () => {
    expect(slaOf(make({}), at(20, 12)).stage).toBe("day1");
    expect(slaOf(make({}), at(22, 12)).stage).toBe("day3");
    expect(slaOf(make({}), at(23, 11)).stage).toBe("late");
    expect(slaOf(make({ status: "solved", closedAt: at(22) }), at(30))).toMatchObject({ stage: "closed", late: false });
    expect(slaOf(make({ status: "not_solved", closedAt: at(28) }), at(30))).toMatchObject({ stage: "closed", late: true });
  });
});

it("cleans codes typed with spaces, small letters or Arabic digits", () => {
  expect(cleanCode(" jeg ٠٠٠000000001 ")).toBe("JEG000000000001");
  expect(isWaybill("JEG00000000001")).toBe(false);
  expect(isAccount("J0086000001")).toBe(true);
});

it("lists the pages around the current one", () => {
  expect(pageList(1, 2)).toEqual([1, 2]);
  expect(pageList(1, 9)).toEqual([1, 2, null, 9]);
  expect(pageList(4, 9)).toEqual([1, 2, 3, 4, 5, null, 9]);
  expect(pageList(5, 9)).toEqual([1, null, 4, 5, 6, null, 9]);
});

describe("filters", () => {
  const cases = [
    make({ id: "a", details: "العميل أخد الشحنة", contracted: true, assigneeId: "me", assigneeName: "Aya" }),
    make({ id: "b", waybill: "JEG000000000777", shipperAccount: "J0086000001", branch: "GI-Haram BR", submittedAt: at(24, 23) }),
    make({ id: "c", status: "solved", closedAt: at(21), assigneeId: "x", assigneeName: "Omar" }),
  ];
  const run = (f: Partial<CaseFilters>, skip?: keyof CaseFilters) =>
    cases.filter(caseMatcher({ ...NO_FILTERS, ...f }, { uid: "me", now: at(25), shipperName: (a) => (a ? "Shop One" : undefined) }, skip)).map((c) => c.id).join("");

  it("searches codes, names and Arabic text", () => {
    expect(run({ q: "٧٧٧" })).toBe("b");
    expect(run({ q: "shop one" })).toBe("b");
    expect(run({ q: "اخد الشحنه" })).toBe("a");
  });
  it("combines filters, and can leave one out", () => {
    expect(run({ assignee: ASSIGNEE_ME })).toBe("a");
    expect(run({ assignee: ASSIGNEE_NONE })).toBe("b");
    expect(run({ team: "kaccount" })).toBe("a");
    expect(run({ stage: "late" })).toBe("a");
    expect(run({ from: "2026-12-24", to: "2026-12-24" })).toBe("b");
    expect(run({ status: "solved", branch: "GI-Haram BR" })).toBe("");
    expect(run({ status: "solved", branch: "GI-Haram BR" }, "status")).toBe("b");
  });
  it("filters open cases by the working days that have passed", () => {
    const shown = (now: number, status: SeizedCase["status"] = "pending") =>
      (["day1", "day2", "day3", "late", "passed3", "passed4"] as const).filter((stage) =>
        caseMatcher({ ...NO_FILTERS, stage }, { uid: null, now, shipperName: () => undefined })(make({ status, closedAt: status === "solved" ? at(24) : null })),
      );
    expect(shown(at(20, 12))).toEqual(["day1"]);
    expect(shown(at(21, 12))).toEqual(["day2"]);
    expect(shown(at(22, 12))).toEqual(["day3"]);
    expect(shown(at(23, 12))).toEqual(["late", "passed3"]);
    expect(shown(at(24, 12))).toEqual(["late", "passed4"]);
    expect(shown(at(24, 12), "solved")).toEqual([]);
  });
  it("puts the oldest open case first and closed ones last", () => {
    expect([...cases].reverse().sort(byUrgency).map((c) => c.id).join("")).toBe("abc");
  });
});
