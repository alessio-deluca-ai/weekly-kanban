import { useCallback, useEffect, useRef, useState } from "react";
import {
  getBoard,
  saveBoard,
  UnauthorizedError,
  undoChange,
  type AIChange,
} from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

/** What can be undone: a change by the chat, or the dates accepted from a plan. */
export type NamedChange = AIChange & { name: "AI change" | "plan" };

export const useBoard = (boardId: number, onSessionExpired: () => void) => {
  const [name, setName] = useState("");
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | "undo" | null>(null);
  // The last change by the AI, until anything else changes the board.
  const [aiChange, setAiChange] = useState<NamedChange | null>(null);
  const unsaved = useRef<BoardData | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);

  const load = useCallback(async () => {
    try {
      const loaded = await getBoard(boardId);
      unsaved.current = null;
      setName(loaded.name);
      setBoard(loaded.board);
      setAiChange(null);
      return true;
    } catch (cause) {
      setBoard(null);
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
      } else {
        setError("load");
      }
      return false;
    }
  }, [boardId, onSessionExpired]);

  useEffect(() => {
    // State is only set once the request finishes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // One save runs at a time. Changes made meanwhile go out together in the next one.
  // Resolves to whether everything was saved.
  const save = async () => {
    try {
      while (unsaved.current) {
        const next = unsaved.current;
        unsaved.current = null;
        await saveBoard(boardId, next);
      }
      return true;
    } catch {
      if (await load()) {
        setError("save");
      }
      return false;
    } finally {
      saving.current = null;
    }
  };

  const changeBoard = (next: BoardData) => {
    setError(null);
    setBoard(next);
    setAiChange(null);
    unsaved.current = next;
    saving.current ??= save();
  };

  const finishSaving = async () => (await saving.current) ?? true;

  /** Show a change by the AI, which the server has already saved. */
  const showAiChange = (change: NamedChange) => {
    setError(null);
    setBoard(change.board);
    setAiChange(change);
  };

  /** Go back to an earlier board. The server refuses if the board changed somewhere else, so nothing is lost. */
  const undo = async ({ board, previous }: AIChange) => {
    setAiChange(null);
    try {
      await undoChange(boardId, { board, previous });
      setError(null);
      setBoard(previous);
      return true;
    } catch {
      if (await load()) {
        setError("undo");
      }
      return false;
    }
  };

  const retryLoad = () => {
    setError(null);
    void load();
  };

  return {
    name,
    board,
    error,
    changeBoard,
    finishSaving,
    aiChange,
    showAiChange,
    undo,
    retryLoad,
    reload: load,
  };
};
