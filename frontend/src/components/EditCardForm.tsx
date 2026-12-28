import { useState, type FormEvent } from "react";
import { DueDateField } from "@/components/DueDateField";
import { fieldClass, quietButtonClass, strongButtonClass } from "@/components/styles";
import type { Card, CardFields } from "@/lib/kanban";

type EditCardFormProps = {
  card: Card;
  onSave: (fields: CardFields) => void;
  onCancel: () => void;
};

export const EditCardForm = ({ card, onSave, onCancel }: EditCardFormProps) => {
  const [title, setTitle] = useState(card.title);
  const [details, setDetails] = useState(card.details);
  const [dueDate, setDueDate] = useState(card.dueDate ?? "");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim()) {
      onSave({
        title: title.trim(),
        details: details.trim(),
        dueDate: dueDate || undefined,
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        aria-label="Title"
        className={`${fieldClass} w-full`}
        required
        autoFocus
      />
      <textarea
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        aria-label="Details"
        rows={4}
        className={`${fieldClass} w-full resize-none`}
      />
      <DueDateField value={dueDate} onChange={setDueDate} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          tabIndex={0}
          type="submit"
          className={strongButtonClass}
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
