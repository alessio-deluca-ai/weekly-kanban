import { describe, expect, it } from "vitest";
import type { Planned, Size } from "@/lib/api";
import { findRoom, formatMinutes, planWeek, type Choice } from "@/lib/plan";

const MON = "2026-12-28";
const TUE = "2026-12-29";
const days = [
  { day: MON, minutes: 120 },
  { day: TUE, minutes: 0 },
];
const choice = (id: string, size: Size, fields: Partial<Choice> = {}): Choice => ({
  id,
  day: MON,
  size,
  state: "open",
  ...fields,
});
const planned = (size: Size): Planned => ({
  id: "x",
  title: "Invented",
  isLinear: false,
  day: MON,
  size,
});

describe("planWeek", () => {
  it("counts 30, 60 and 120 minutes", () => {
    for (const [size, minutes] of [["small", 30], ["medium", 60], ["large", 120]] as const) {
      const { loads } = planWeek(days, [planned(size)], [choice("a", size)]);
      expect(loads[MON]).toEqual({ free: 120, planned: 2 * minutes });
      expect(loads[TUE]).toEqual({ free: 0, planned: 0 });
    }
  });

  it("fits a day that is exactly full, and nothing more", () => {
    const rows = [choice("a", "medium"), choice("b", "small"), choice("c", "small")];
    expect([...planWeek(days, [], rows).tooFull]).toEqual([]);
    expect([...planWeek(days, [], [...rows, choice("d", "small")]).tooFull]).toEqual(["d"]);
  });

  it("counts what has a day first, then accepted ones, then from the top", () => {
    const rows = [
      choice("top", "medium"),
      choice("accepted", "medium", { state: "accepted" }),
    ];
    expect([...planWeek(days, [planned("small")], rows).tooFull]).toEqual(["top"]);
  });

  it("leaves out refused proposals and those not in this week", () => {
    const rows = [
      choice("a", "large", { state: "refused" }),
      choice("b", "large", { day: null }),
      choice("c", "large"),
    ];
    const { loads, tooFull } = planWeek(days, [], rows);
    expect(loads[MON].planned).toBe(120);
    expect(tooFull.size).toBe(0);
  });

  it("fits nothing on a day without free time", () => {
    const { tooFull } = planWeek(days, [], [choice("a", "small", { day: TUE })]);
    expect([...tooFull]).toEqual(["a"]);
  });
});

it("says what was already counted on the day of a proposal", () => {
  const rows = [
    choice("a", "small"),
    choice("b", "small"),
    choice("c", "small", { state: "accepted" }),
    choice("d", "small", { day: null }),
  ];
  const { before } = planWeek(days, [planned("medium")], rows);
  expect(before).toEqual({ c: 60, a: 90, b: 120 });
});

describe("findRoom", () => {
  const WED = "2026-12-30";
  const THU = "2026-12-31";
  const week = [...days, { day: WED, minutes: 60 }, { day: THU, minutes: 120 }];
  const names = week.map(({ day }) => day);
  const find = (size: Size, others: Choice[] = []) => {
    const own = choice("own", size);
    const rows = [choice("first", "large"), own, ...others];
    return findRoom(names, planWeek(week, [], rows).loads, own);
  };

  it("takes the first day with enough room, also if it is just enough", () => {
    expect(find("small")).toBe(WED);
    expect(find("medium")).toBe(WED);
    expect(find("large")).toBe(THU);
  });

  it("counts the other proposals on that day, but not refused ones", () => {
    const other = choice("other", "small", { day: WED });
    expect(find("medium", [other])).toBe(THU);
    expect(find("medium", [{ ...other, state: "refused" }])).toBe(WED);
  });

  it("finds nothing if no day has room", () => {
    expect(find("large", [choice("other", "small", { day: THU })])).toBeNull();
  });
});

it("writes minutes as hours", () => {
  expect([0, 45, 60, 390].map(formatMinutes)).toEqual(["0 h", "45 min", "1 h", "6 h 30 min"]);
});
