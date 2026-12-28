import { useState } from "react";

export type View = "board" | "week";

/** Board or week, remembered for each board in this browser. */
export const useView = (boardId: number) => {
  const storageKey = `view-${boardId}`;
  const [view, setView] = useState<View>(() =>
    localStorage.getItem(storageKey) === "week" ? "week" : "board"
  );
  const chooseView = (next: View) => {
    localStorage.setItem(storageKey, next);
    setView(next);
  };
  return [view, chooseView] as const;
};
