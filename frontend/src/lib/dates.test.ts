import { briefDay } from "@/lib/dates";

it.each([
  ["2026-12-28", "28 Dec"],
  ["2027-01-15", "15 Jan"],
  ["2027-06-28", "28 Jun"],
  ["2027-06-29", "29 Jun 2027"],
  ["2026-06-28", "28 Jun"],
  ["2026-06-27", "27 Jun 2026"],
])("shows %s as %s", (day, text) => {
  expect(briefDay(day, "2026-12-28")).toBe(text);
});
