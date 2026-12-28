import { useState } from "react";

/** Whether the chat is open, remembered for each board in this browser. */
export const useChatOpen = (boardId: number) => {
  const storageKey = `chat-${boardId}`;
  const [isOpen, setIsOpen] = useState(
    () => localStorage.getItem(storageKey) === "open"
  );
  const choose = (next: boolean) => {
    localStorage.setItem(storageKey, next ? "open" : "closed");
    setIsOpen(next);
  };
  return [isOpen, choose] as const;
};
