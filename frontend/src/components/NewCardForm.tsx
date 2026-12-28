import { useState, type FormEvent } from "react";
import { DueDateField } from "@/components/DueDateField";
import { PlusIcon } from "@/components/icons";
import { fieldClass, mainButtonClass, quietButtonClass } from "@/components/styles";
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
          className="space-y-3 border-t border-[var(--line)] pt-3"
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
              type="submit"
              className={mainButtonClass}
            >
              Add card
            </button>
            <button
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
          onClick={() => setIsOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg p-2 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)]"
        >
          <PlusIcon />
          Add a card
        </button>
      )}
    </div>
  );
};
