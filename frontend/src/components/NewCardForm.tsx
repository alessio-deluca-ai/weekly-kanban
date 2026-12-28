import { useState, type FormEvent } from "react";
import { DueDateField } from "@/components/DueDateField";
import { PlusIcon } from "@/components/icons";
import { fieldClass, quietButtonClass, strongButtonClass } from "@/components/styles";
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
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-lg bg-[var(--card)] p-3"
        >
          <input
            value={formState.title}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, title: event.target.value }))
            }
            aria-label="Card title"
            placeholder="Card title"
            className={`${fieldClass} w-full`}
            required
            autoFocus
          />
          <textarea
            value={formState.details}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, details: event.target.value }))
            }
            aria-label="Details"
            placeholder="Details"
            rows={3}
            className={`${fieldClass} w-full resize-none`}
          />
          <DueDateField
            value={formState.dueDate}
            onChange={(dueDate) => setFormState((prev) => ({ ...prev, dueDate }))}
          />
          <div className="flex items-center gap-2">
            <button
              tabIndex={0}
              type="submit"
              className={strongButtonClass}
            >
              Add card
            </button>
            <button
              tabIndex={0}
              type="button"
              onClick={close}
              className={quietButtonClass}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          tabIndex={0}
          onClick={() => setIsOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-muted)] transition hover:bg-[var(--hover)] hover:text-[var(--text)]"
        >
          <PlusIcon />
          Add a card
        </button>
      )}
    </div>
  );
};
