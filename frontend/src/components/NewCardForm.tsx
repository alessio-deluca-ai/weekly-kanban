import { useState, type FormEvent } from "react";
import { DueDateField } from "@/components/DueDateField";
import { PlusIcon } from "@/components/icons";
import type { CardFields } from "@/lib/kanban";

const initialFormState = { title: "", details: "", dueDate: "" };

type NewCardFormProps = {
  onAdd: (fields: CardFields) => void;
};

export const NewCardForm = ({ onAdd }: NewCardFormProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [formState, setFormState] = useState(initialFormState);

  const close = () => {
    setIsOpen(false);
    setFormState(initialFormState);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formState.title.trim()) {
      return;
    }
    onAdd({
      title: formState.title.trim(),
      details: formState.details.trim(),
      dueDate: formState.dueDate || undefined,
    });
    close();
  };

  return (
    <div className="mt-2">
      {isOpen ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            value={formState.title}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, title: event.target.value }))
            }
            placeholder="Card title"
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm font-medium text-[var(--text)] transition"
            required
            autoFocus
          />
          <textarea
            value={formState.details}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, details: event.target.value }))
            }
            placeholder="Details"
            rows={3}
            className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-muted)] transition"
          />
          <DueDateField
            value={formState.dueDate}
            onChange={(dueDate) => setFormState((prev) => ({ ...prev, dueDate }))}
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--on-accent)] transition hover:brightness-110"
            >
              Add card
            </button>
            <button
              type="button"
              onClick={close}
              className="rounded-full border border-[var(--line)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] transition hover:text-[var(--text)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)]"
        >
          <PlusIcon />
          Add a card
        </button>
      )}
    </div>
  );
};
