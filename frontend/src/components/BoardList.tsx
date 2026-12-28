import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Header } from "@/components/Header";
import { PencilIcon, TrashIcon } from "@/components/icons";
import {
  dangerButtonClass,
  fieldClass,
  iconButtonClass,
  mainButtonClass,
  quietButtonClass,
} from "@/components/styles";
import {
  createBoard,
  deleteBoard,
  errorMessage,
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

const inputClass = `${fieldClass} flex-1`;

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
          tabIndex={0}
          type="submit"
          disabled={!draft.trim()}
          className={mainButtonClass}
        >
          Save
        </button>
        <button
          tabIndex={0}
          type="button"
          onClick={onCancel}
          className={quietButtonClass}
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
      <main className="flex flex-col gap-4 px-4 pb-6 pt-2 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--text)]">
            Your boards
          </h2>
          <form onSubmit={handleCreate} className="flex w-full gap-2 sm:w-auto">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-label="New board name"
              placeholder="New board name"
              maxLength={100}
              className={`${inputClass} sm:w-[256px]`}
            />
            <button
              tabIndex={0}
              type="submit"
              disabled={isBusy || !name.trim()}
              className={mainButtonClass}
            >
              Create board
            </button>
          </form>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-[var(--error)]">
            {error}
          </p>
        ) : null}

        {boards === null ? (
          error ? (
            <button
              tabIndex={0}
              type="button"
              onClick={() => run(load)}
              className={`self-start ${mainButtonClass}`}
            >
              Try again
            </button>
          ) : (
            <p role="status" className="text-sm text-[var(--text-muted)]">
              Loading your boards...
            </p>
          )
        ) : boards.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            You have no boards. Create one to get started.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
            {boards.map((board) => (
              <li
                key={board.id}
                className="flex min-h-[96px] items-start gap-1 rounded-lg border border-[var(--line)] bg-[var(--card)] p-3"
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
                      Delete <strong className="font-semibold">{board.name}</strong> and all its cards? This
                      cannot be undone.
                    </p>
                    <div className="flex gap-2">
                      <button
                        tabIndex={0}
                        type="button"
                        onClick={() => change(() => deleteBoard(board.id))}
                        className={dangerButtonClass}
                      >
                        Delete board
                      </button>
                      <button
                        tabIndex={0}
                        type="button"
                        onClick={() => setOpen(null)}
                        autoFocus
                        className={quietButtonClass}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <a
                      tabIndex={0}
                      href={boardUrl(board.id)}
                      className="min-w-0 flex-1 self-stretch break-words text-base font-semibold text-[var(--text)] transition hover:underline"
                    >
                      {board.name}
                    </a>
                    <div className="-mr-2 -mt-2 flex shrink-0 max-sm:gap-2">
                      <button
                        tabIndex={0}
                        type="button"
                        onClick={() => setOpen({ id: board.id, action: "rename" })}
                        disabled={isBusy}
                        aria-label={`Rename ${board.name}`}
                        title="Rename"
                        className={`${iconButtonClass} hover:text-[var(--text)]`}
                      >
                        <PencilIcon />
                      </button>
                      <button
                        tabIndex={0}
                        type="button"
                        onClick={() => setOpen({ id: board.id, action: "delete" })}
                        disabled={isBusy}
                        aria-label={`Delete ${board.name}`}
                        title="Delete"
                        className={`${iconButtonClass} hover:text-[var(--error)]`}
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
