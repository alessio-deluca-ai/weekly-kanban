import { describe, expect, it } from "vitest";
import type { Planned, Size } from "@/lib/api";
import { formatMinutes, planWeek, type Choice } from "@/lib/plan";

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

it("writes minutes as hours", () => {
  expect([0, 45, 60, 390].map(formatMinutes)).toEqual(["0 h", "45 min", "1 h", "6 h 30 min"]);
});
