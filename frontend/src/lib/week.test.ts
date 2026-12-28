import { addDays, mondayOf, weekDays, weekPlace, whyBlocked } from "@/lib/week";

it("crosses the new year", () => {
  expect(weekDays(mondayOf("2027-01-01"))).toEqual([
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
});

it.each([
  ["2026-12-28", "2026-12-28"],
  ["2027-01-03", "2026-12-28"],
  ["2027-01-04", "2027-01-04"],
  ["2028-03-01", "2028-02-28"],
])("finds the Monday of %s", (day, monday) => {
  expect(mondayOf(day)).toBe(monday);
});

it("counts days across a leap day and the change to summer time", () => {
  expect(addDays("2028-02-28", 2)).toBe("2028-03-01");
  expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
  expect(addDays("2027-01-04", -7)).toBe("2026-12-28");
});

it.each([
  ["2026-12-31", false, "late"],
  ["2027-01-01", false, "2027-01-01"],
  [undefined, false, "none"],
  [null, false, "none"],
  // Finished cards are never in Late or No date.
  ["2026-12-31", true, "2026-12-31"],
  [undefined, true, null],
])("places a card due %s, finished: %s", (due, isFinished, place) => {
  expect(weekPlace(due, isFinished, "2027-01-01")).toBe(place);
});

it("blocks Late, and No date for a finished card", () => {
  expect(whyBlocked("late", false)).toMatch("Not allowed");
  expect(whyBlocked("late", true)).toMatch("Not allowed");
  expect(whyBlocked("none", true)).toMatch("Not allowed");
  expect(whyBlocked("none", false)).toBeNull();
  expect(whyBlocked("2026-12-01", true)).toBeNull();
});
