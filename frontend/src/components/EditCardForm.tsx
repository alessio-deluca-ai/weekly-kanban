import { useState, type FormEvent } from "react";
import { DueDateField } from "@/components/DueDateField";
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
        className="w-full rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm font-medium text-[var(--text)] transition"
        required
        autoFocus
      />
      <textarea
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        aria-label="Details"
        rows={4}
        className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-muted)] transition"
      />
      <DueDateField value={dueDate} onChange={setDueDate} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--on-accent)] transition hover:brightness-110"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-[var(--line)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] transition hover:text-[var(--text)]"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
