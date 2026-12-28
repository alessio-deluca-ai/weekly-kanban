import type { LinearTask } from "@/lib/api";
import type { Column } from "@/lib/kanban";

/** "To do" and "Todo" are the same, and so are "In Review" and "Review". */
const simplify = (name: string) =>
  name
    .toLowerCase()
    .replace(/^\s*in[\s-]+/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

// Simplified column names for a type of status, best first.
const NOT_STARTED = ["todo", "backlog"];
const COLUMNS_BY_TYPE: Record<string, string[]> = {
  triage: NOT_STARTED,
  backlog: NOT_STARTED,
  unstarted: NOT_STARTED,
  started: ["progress", "doing"],
};

/** The column for a Linear status: by name, then by type, then the first one. */
export const matchColumn = (columns: Column[], state: LinearTask["state"]) => {
  const names = [simplify(state.name), ...(COLUMNS_BY_TYPE[state.type] ?? [])];
  for (const name of names) {
    const column = columns.find((item) => name && simplify(item.title) === name);
    if (column) {
      return column;
    }
  }
  return columns[0];
};
