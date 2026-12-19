import { useCallback, useEffect, useRef, useState } from "react";
import { getBoard, saveBoard, UnauthorizedError } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

export const useBoard = (onSessionExpired: () => void) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const unsaved = useRef<BoardData | null>(null);
  const isSaving = useRef(false);

  const load = useCallback(async () => {
    try {
      const loaded = await getBoard();
      unsaved.current = null;
      setBoard(loaded);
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
  }, [onSessionExpired]);

  useEffect(() => {
    // State is only set once the request finishes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // One save runs at a time. Changes made meanwhile go out together in the next one.
  const save = async () => {
    if (isSaving.current) {
      return;
    }
    isSaving.current = true;
    try {
      while (unsaved.current) {
        const next = unsaved.current;
        unsaved.current = null;
        await saveBoard(next);
      }
    } catch {
      if (await load()) {
        setError("save");
      }
    } finally {
      isSaving.current = false;
    }
  };

  const changeBoard = (next: BoardData) => {
    setError(null);
    setBoard(next);
    unsaved.current = next;
    void save();
  };

  const retryLoad = () => {
    setError(null);
    void load();
  };

  return { board, error, changeBoard, retryLoad };
};
