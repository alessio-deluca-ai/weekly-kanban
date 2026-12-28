import { useCallback, useEffect, useState } from "react";
import {
  errorMessage,
  getCalendarStatus,
  getCalendarWeek,
  UnauthorizedError,
  type CalendarWeek,
} from "@/lib/api";

type Loaded = CalendarWeek & { monday: string; at: Date };

/** The user's calendar for one week. It is only shown, never saved.
 *
 * It loads when the board opens, when it is switched on, for another week and on
 * refresh, never by itself. The switch is remembered for each board, in this browser. */
export const useCalendar = (
  boardId: number,
  monday: string,
  onSessionExpired: () => void
) => {
  const storageKey = `calendar-${boardId}`;
  const [isSetUp, setIsSetUp] = useState<boolean | null>(null);
  const [isWanted, setIsWanted] = useState(
    () => localStorage.getItem(storageKey) !== "off"
  );
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  // Counts the times the user asked for a refresh.
  const [refreshes, setRefreshes] = useState(0);
  const isOn = isSetUp === true && isWanted;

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

  useEffect(() => {
    getCalendarStatus()
      .then((status) => setIsSetUp(status.isSetUp))
      .catch(showError);
  }, [showError]);

  useEffect(() => {
    if (!isOn) {
      return;
    }
    // An answer for a week that is not shown any more is left out.
    let isCurrent = true;
    getCalendarWeek(monday)
      .then((week) => {
        if (isCurrent) {
          setLoaded({ ...week, monday, at: new Date() });
          setError("");
        }
      })
      .catch((cause) => {
        if (isCurrent) {
          showError(cause);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [isOn, monday, refreshes, showError]);

  const setIsOn = (next: boolean) => {
    localStorage.setItem(storageKey, next ? "on" : "off");
    setIsWanted(next);
    setError("");
    if (!next) {
      setLoaded(null);
    }
  };

  return {
    isSetUp,
    isOn,
    setIsOn,
    events: isOn && loaded?.monday === monday ? loaded.events : [],
    isDemo: loaded?.demo ?? false,
    updatedAt: loaded?.at ?? null,
    problem: error || (loaded?.problems.join(" ") ?? ""),
    refresh: () => setRefreshes((count) => count + 1),
  };
};
