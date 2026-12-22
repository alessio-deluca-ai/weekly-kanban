import { useCallback, useEffect, useRef, useState } from "react";
import { getBoard, saveBoard, UnauthorizedError } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

export const useBoard = (boardId: number, onSessionExpired: () => void) => {
  const [name, setName] = useState("");
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const unsaved = useRef<BoardData | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);

  const load = useCallback(async () => {
    try {
      const loaded = await getBoard(boardId);
      unsaved.current = null;
      setName(loaded.name);
      setBoard(loaded.board);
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
    unsaved.current = next;
    saving.current ??= save();
  };

  const finishSaving = async () => (await saving.current) ?? true;

  /** Show a board that the server has already saved. */
  const showBoard = (next: BoardData) => {
    setError(null);
    setBoard(next);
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
    showBoard,
    retryLoad,
  };
};
