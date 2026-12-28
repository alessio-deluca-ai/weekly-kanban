import { useState } from "react";

export type View = "board" | "week";
export type WeekLayout = "columns" | "list";

/** One of two choices, remembered in this browser. The first one is the start. */
const useChoice = <T extends string>(storageKey: string, first: T, second: T) => {
  const [choice, setChoice] = useState<T>(() =>
    localStorage.getItem(storageKey) === second ? second : first
  );
  const choose = (next: T) => {
    localStorage.setItem(storageKey, next);
    setChoice(next);
  };
  return [choice, choose] as const;
};

/** Board or week, remembered for each board. */
export const useView = (boardId: number) =>
  useChoice<View>(`view-${boardId}`, "board", "week");

/** The week as columns or as a list, remembered for each board. */
export const useWeekLayout = (boardId: number) =>
  useChoice<WeekLayout>(`week-layout-${boardId}`, "columns", "list");
