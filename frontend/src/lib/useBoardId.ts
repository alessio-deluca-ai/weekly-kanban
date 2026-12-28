import { useSyncExternalStore } from "react";

export const boardUrl = (id: number) => `#/boards/${id}`;
export const linearUrl = "#/linear";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** The board in the page address, "linear", or null for the board list. The site is one static
 * page, so the board is in the hash. That keeps refresh and the back button working. */
export const useBoardId = () => {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => ""
  );
  if (hash === linearUrl) {
    return "linear";
  }
  const id = /^#\/boards\/(\d+)$/.exec(hash)?.[1];
  return id ? Number(id) : null;
};
