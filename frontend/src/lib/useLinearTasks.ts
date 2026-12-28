import { useCallback, useEffect, useState } from "react";
import {
  errorMessage,
  getLinearStatus,
  getLinearTasks,
  UnauthorizedError,
  type LinearTasks,
} from "@/lib/api";

/** The user's Linear tasks, kept apart from the board so they are never saved with it.
 *
 * They load when the board opens, when they are switched on and on refresh, never by
 * themselves. The switch is remembered for each board, in this browser. */
export const useLinearTasks = (boardId: number, onSessionExpired: () => void) => {
  const storageKey = `linear-tasks-${boardId}`;
  const [isSetUp, setIsSetUp] = useState<boolean | null>(null);
  const [isWanted, setIsWanted] = useState(
    () => localStorage.getItem(storageKey) !== "off"
  );
  const [loaded, setLoaded] = useState<(LinearTasks & { at: Date }) | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const showError = useCallback(
    (cause: unknown) => {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
      } else {
        setError(errorMessage(cause));
      }
    },
    [onSessionExpired]
  );

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const answer = await getLinearTasks();
      setLoaded({ ...answer, at: new Date() });
      setError("");
    } catch (cause) {
      showError(cause);
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    getLinearStatus()
      .then((status) => {
        setIsSetUp(status.isSetUp);
        if (status.isSetUp && localStorage.getItem(storageKey) !== "off") {
          void load();
        }
      })
      .catch(showError);
  }, [load, showError, storageKey]);

  const setIsOn = (next: boolean) => {
    localStorage.setItem(storageKey, next ? "on" : "off");
    setIsWanted(next);
    setError("");
    if (next) {
      void load();
    }
  };

  const isOn = isSetUp === true && isWanted;
  return {
    isSetUp,
    isOn,
    setIsOn,
    tasks: isOn && loaded ? loaded.tasks : [],
    isDemo: loaded?.demo ?? false,
    updatedAt: loaded?.at ?? null,
    isLoading,
    error,
    refresh: load,
  };
};
