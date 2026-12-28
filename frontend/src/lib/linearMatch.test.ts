import { matchColumn } from "@/lib/linearMatch";

const board = (...titles: string[]) =>
  titles.map((title) => ({ id: title, title, cardIds: [] }));
const demo = board("Backlog", "Discovery", "In Progress", "Review", "Done");

it.each([
  // By name.
  ["Todo", "unstarted", board("Backlog", "To do"), "To do"],
  ["To Do", "unstarted", board("Backlog", "TODO"), "TODO"],
  ["in-progress", "started", demo, "In Progress"],
  ["In Review", "started", demo, "Review"],
  ["Discovery", "started", demo, "Discovery"],
  // By type.
  ["Triage", "triage", demo, "Backlog"],
  ["Todo", "unstarted", demo, "Backlog"],
  ["Icebox", "backlog", board("Ideas", "To do", "Doing"), "To do"],
  ["Blocked", "started", demo, "In Progress"],
  ["Blocked", "started", board("Ideas", "To do", "Doing"), "Doing"],
  // Nothing fits.
  ["Blocked", "started", board("One", "Two"), "One"],
  ["Todo", "unstarted", board("One", "Two"), "One"],
  ["Odd", "a new type", demo, "Backlog"],
  ["!!!", "started", board("One", "???"), "One"],
])("puts %s (%s) in the right column", (name, type, columns, expected) => {
  expect(matchColumn(columns, { name, type }).title).toBe(expected);
});
