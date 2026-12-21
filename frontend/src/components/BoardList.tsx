import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Header } from "@/components/Header";
import { PencilIcon, TrashIcon } from "@/components/icons";
import {
  ApiError,
  createBoard,
  deleteBoard,
  getBoards,
  renameBoard,
  UnauthorizedError,
  type BoardSummary,
} from "@/lib/api";
import { boardUrl } from "@/lib/useBoardId";

type BoardListProps = {
  onLogout: () => void;
  onSessionExpired: () => void;
};

const inputClass =
  "min-w-0 flex-1 rounded-lg border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]";
const cancelClass =
  "rounded-lg px-3 py-1.5 text-sm font-semibold text-[var(--navy-dark)] transition hover:bg-[var(--surface)]";
const iconClass =
  "rounded-md p-1.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)]";
const submitClass =
  "rounded-lg bg-[var(--secondary-purple)] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50";

export const BoardList = ({ onLogout, onSessionExpired }: BoardListProps) => {
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [name, setName] = useState("");
  // The board being renamed or deleted, if any.
  const [open, setOpen] = useState<{
    id: number;
    action: "rename" | "delete";
  } | null>(null);
  const [newName, setNewName] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const showError = useCallback(
    (cause: unknown) => {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
        return;
      }
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not reach the server. Please try again."
      );
    },
    [onSessionExpired]
  );

  const load = useCallback(
    () => getBoards().then(setBoards).catch(showError),
    [showError]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      showError(cause);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    void run(async () => {
      const created = await createBoard(name.trim());
      window.location.hash = boardUrl(created.id);
    });
  };

  const change = (action: () => Promise<void>) =>
    run(async () => {
      setOpen(null);
      try {
        await action();
      } finally {
        // Also after an error, as the board may already be gone.
        await load();
      }
    });

  const handleRename = (event: FormEvent<HTMLFormElement>, id: number) => {
    event.preventDefault();
    if (newName.trim()) {
      void change(() => renameBoard(id, newName.trim()));
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <Header title="Kanban Studio" onLogout={onLogout} />
      <main className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[var(--navy-dark)]">
            Your boards
          </h2>
          <form onSubmit={handleCreate} className="flex w-full gap-2 sm:w-auto">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-label="New board name"
              placeholder="New board name"
              maxLength={100}
              className={`${inputClass} sm:w-64`}
            />
            <button
              type="submit"
              disabled={isBusy || !name.trim()}
              className={submitClass}
            >
              Create board
            </button>
          </form>
        </div>

        {error ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        ) : null}

        {boards === null ? (
          error ? (
            <button
              type="button"
              onClick={() => run(load)}
              className={`self-start ${submitClass}`}
            >
              Try again
            </button>
          ) : (
            <p role="status" className="text-sm text-[var(--gray-text)]">
              Loading your boards...
            </p>
          )
        ) : boards.length === 0 ? (
          <p className="text-sm text-[var(--gray-text)]">
            You have no boards. Create one to get started.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
            {boards.map((board) => (
              <li
                key={board.id}
                className="flex min-h-24 items-start gap-1 rounded-xl border border-[var(--stroke)] border-t-2 border-t-[var(--accent-yellow)] bg-white p-3 shadow-[0_1px_3px_rgba(3,33,71,0.1)] transition hover:shadow-[0_4px_12px_rgba(3,33,71,0.14)]"
              >
                {open?.id === board.id && open.action === "rename" ? (
                  <form
                    onSubmit={(event) => handleRename(event, board.id)}
                    className="flex min-w-0 flex-1 flex-col gap-3"
                  >
                    <input
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                      aria-label="Board name"
                      maxLength={100}
                      autoFocus
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={!newName.trim()}
                        className={submitClass}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(null)}
                        className={cancelClass}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : open?.id === board.id ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <p className="break-words text-sm text-[var(--navy-dark)]">
                      Delete <strong>{board.name}</strong> and all its cards? This
                      cannot be undone.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => change(() => deleteBoard(board.id))}
                        className="rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:brightness-110"
                      >
                        Delete board
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(null)}
                        autoFocus
                        className={cancelClass}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <a
                      href={boardUrl(board.id)}
                      className="min-w-0 flex-1 self-stretch break-words font-display text-base font-semibold text-[var(--navy-dark)] transition hover:text-[var(--primary-blue)]"
                    >
                      {board.name}
                    </a>
                    <div className="-mr-1.5 -mt-1 flex shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNewName(board.name);
                          setOpen({ id: board.id, action: "rename" });
                        }}
                        disabled={isBusy}
                        aria-label={`Rename ${board.name}`}
                        title="Rename"
                        className={`${iconClass} hover:text-[var(--primary-blue)]`}
                      >
                        <PencilIcon />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen({ id: board.id, action: "delete" })}
                        disabled={isBusy}
                        aria-label={`Delete ${board.name}`}
                        title="Delete"
                        className={`${iconClass} hover:text-red-700`}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
};
