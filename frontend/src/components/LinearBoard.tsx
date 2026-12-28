import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { BackIcon, RefreshIcon } from "@/components/icons";
import { LinearCard } from "@/components/LinearCard";
import { ReadOnlyBadge } from "@/components/ReadOnlyBadge";
import {
  errorMessage,
  getLinearBoard,
  UnauthorizedError,
  type LinearBoardData,
  type LinearColumn,
} from "@/lib/api";
import { localDay } from "@/lib/dates";

type LinearBoardProps = {
  onLogout: () => void;
  onSessionExpired: () => void;
};

type ColumnProps = {
  column: LinearColumn;
  today: string;
};

const Column = ({ column, today }: ColumnProps) => (
  <section
    aria-label={column.title}
    className="flex min-w-0 flex-col rounded-2xl bg-[var(--panel)] p-3"
  >
    <div className="flex items-center gap-2 border-b-2 border-[var(--line)] pb-2">
      <h2 className="min-w-0 flex-1 break-words font-display text-base font-semibold text-[var(--text)]">
        {column.title}
      </h2>
      <span
        title="Tasks in this column"
        className="rounded-full bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]"
      >
        {column.tasks.length}
      </span>
    </div>
    <div className="-mx-1 mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
      {column.tasks.map((task) => (
        <LinearCard key={task.identifier} task={task} today={today} />
      ))}
      {column.tasks.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--text-muted)]">No tasks</p>
      ) : null}
    </div>
  </section>
);

/** The user's open Linear tasks. It has no way to change them, and no AI chat. */
export const LinearBoard = ({ onLogout, onSessionExpired }: LinearBoardProps) => {
  const [loaded, setLoaded] = useState<{
    board: LinearBoardData;
    at: Date;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const board = await getLinearBoard();
      setLoaded({ board, at: new Date() });
      setError("");
    } catch (cause) {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
        return;
      }
      setError(errorMessage(cause));
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    // State is only set once the request finishes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const handleRefresh = () => {
    setIsLoading(true);
    void load();
  };

  return (
    <div className="flex min-h-dvh flex-col sm:h-dvh">
      <Header
        title="Linear"
        onLogout={onLogout}
        back={
          <a
            href="#"
            aria-label="All boards"
            title="All boards"
            className="-ml-1.5 rounded-lg p-2.5 text-[var(--text-muted)] transition hover:bg-[var(--hover)] hover:text-[var(--text)]"
          >
            <BackIcon />
          </a>
        }
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-[var(--on-accent)] transition hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]"
          >
            <RefreshIcon />
            Refresh
          </button>
        }
      />

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-4 text-sm text-[var(--text-muted)]">
          <ReadOnlyBadge />
          <p>
            {loaded?.board.demo
              ? "Demo mode: these tasks are invented."
              : "Your open tasks. Click one to open it in Linear."}
          </p>
          {loaded ? (
            <p className="sm:ml-auto">
              Last update: {loaded.at.toLocaleTimeString("en-GB")}
            </p>
          ) : null}
        </div>
        {error ? (
          <p
            role="alert"
            className="px-4 pt-3 text-sm font-medium text-[var(--error)]"
          >
            {error}
          </p>
        ) : null}
        {loaded ? (
          <div
            // The same columns as on the other boards.
            className="grid flex-1 gap-3 p-4 sm:min-h-0 sm:auto-cols-[minmax(208px,1fr)] sm:grid-flow-col sm:grid-rows-[minmax(0,1fr)] sm:overflow-x-auto"
          >
            {loaded.board.columns.map((column, index) => (
              <Column
                key={index}
                column={column}
                today={localDay(loaded.at)}
              />
            ))}
          </div>
        ) : isLoading ? (
          <p role="status" className="p-4 text-sm text-[var(--text-muted)]">
            Loading your Linear tasks...
          </p>
        ) : null}
      </main>
    </div>
  );
};
