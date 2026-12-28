import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Header } from "@/components/Header";
import { PencilIcon, TrashIcon } from "@/components/icons";
import { ReadOnlyBadge } from "@/components/ReadOnlyBadge";
import {
  createBoard,
  deleteBoard,
  errorMessage,
  getBoards,
  renameBoard,
  UnauthorizedError,
  type BoardSummary,
} from "@/lib/api";
import { boardUrl, linearUrl } from "@/lib/useBoardId";

type BoardListProps = {
  onLogout: () => void;
  onSessionExpired: () => void;
};

const inputClass =
  "min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text)] transition";
const cancelClass =
  "rounded-lg px-3 py-1.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)]";
const iconClass =
  "rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--hover)]";
const submitClass =
  "rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] transition hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]";

type RenameFormProps = {
  name: string;
  onSave: (name: string) => void;
  onCancel: () => void;
};

const RenameForm = ({ name, onSave, onCancel }: RenameFormProps) => {
  const [draft, setDraft] = useState(name);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.trim()) {
      onSave(draft.trim());
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-w-0 flex-1 flex-col gap-3"
    >
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label="Board name"
        maxLength={100}
        autoFocus
        className={inputClass}
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!draft.trim()}
          className={submitClass}
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={cancelClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

export const BoardList = ({ onLogout, onSessionExpired }: BoardListProps) => {
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [name, setName] = useState("");
  // The board being renamed or deleted, if any.
  const [open, setOpen] = useState<{
    id: number;
    action: "rename" | "delete";
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const showError = useCallback(
    (cause: unknown) => {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
        return;
      }
      setError(errorMessage(cause));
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

  return (
    <div className="flex min-h-dvh flex-col">
      <Header title="Kanban Studio" onLogout={onLogout} />
      <main className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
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
          <p role="alert" className="text-sm font-medium text-[var(--error)]">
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
            <p role="status" className="text-sm text-[var(--text-muted)]">
              Loading your boards...
            </p>
          )
        ) : (
          <>
            {boards.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                You have no boards. Create one to get started.
              </p>
            ) : null}
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
              {boards.map((board) => (
                <li
                  key={board.id}
                  className="flex min-h-24 items-start gap-1 rounded-xl border border-[var(--line)] border-t-2 border-t-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow-card)] transition hover:shadow-[var(--shadow-card-hover)]"
                >
                  {open?.id === board.id && open.action === "rename" ? (
                    <RenameForm
                      name={board.name}
                      onSave={(newName) =>
                        change(() => renameBoard(board.id, newName))
                      }
                      onCancel={() => setOpen(null)}
                    />
                  ) : open?.id === board.id ? (
                    <div className="flex min-w-0 flex-1 flex-col gap-3">
                      <p className="break-words text-sm text-[var(--text)]">
                        Delete <strong>{board.name}</strong> and all its cards? This
                        cannot be undone.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => change(() => deleteBoard(board.id))}
                          className="rounded-lg bg-[var(--error)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)] transition hover:brightness-110"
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
                        className="min-w-0 flex-1 self-stretch break-words font-display text-base font-semibold text-[var(--text)] transition hover:underline"
                      >
                        {board.name}
                      </a>
                      <div className="-mr-1.5 -mt-1 flex shrink-0">
                        <button
                          type="button"
                          onClick={() => setOpen({ id: board.id, action: "rename" })}
                          disabled={isBusy}
                          aria-label={`Rename ${board.name}`}
                          title="Rename"
                          className={`${iconClass} hover:text-[var(--text)]`}
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpen({ id: board.id, action: "delete" })}
                          disabled={isBusy}
                          aria-label={`Delete ${board.name}`}
                          title="Delete"
                          className={`${iconClass} hover:text-[var(--error)]`}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                  </>
                )}
              </li>
            ))}
            <li className="flex min-h-24 items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow-card)] transition hover:shadow-[var(--shadow-card-hover)]">
              <a
                href={linearUrl}
                className="min-w-0 flex-1 self-stretch font-display text-base font-semibold text-[var(--text)] transition hover:underline"
              >
                Linear
              </a>
              <ReadOnlyBadge />
            </li>
          </ul>
          </>
        )}
      </main>
    </div>
  );
};
