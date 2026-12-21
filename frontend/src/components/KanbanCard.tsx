import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { EditCardForm } from "@/components/EditCardForm";
import { PencilIcon, TrashIcon } from "@/components/icons";
import type { Card } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  onEdit: (cardId: string, title: string, details: string) => void;
  onDelete: (cardId: string) => void;
};

const buttonClass =
  "rounded-md p-1.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)]";

export const KanbanCard = ({ card, onEdit, onDelete }: KanbanCardProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // The card is not a drag handle while editing, so text can be selected.
  const dragProps = isEditing ? {} : { ...attributes, ...listeners };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={clsx(
        "rounded-xl border border-[var(--stroke)] bg-white p-3 shadow-[0_1px_3px_rgba(3,33,71,0.1)] hover:shadow-[0_4px_12px_rgba(3,33,71,0.14)]",
        "transition-all duration-150",
        isDragging && "opacity-60 shadow-[0_18px_32px_rgba(3,33,71,0.16)]"
      )}
      {...dragProps}
      data-testid={`card-${card.id}`}
    >
      {isEditing ? (
        <EditCardForm
          card={card}
          onSave={(title, details) => {
            onEdit(card.id, title, details);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          <div className="flex items-start gap-1">
            <h4 className="min-w-0 flex-1 break-words font-display text-[15px] font-semibold leading-snug text-[var(--navy-dark)]">
              {card.title}
            </h4>
            <div className="-mr-1.5 -mt-1 flex shrink-0">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className={clsx(buttonClass, "hover:text-[var(--primary-blue)]")}
                aria-label={`Edit ${card.title}`}
                title="Edit"
              >
                <PencilIcon />
              </button>
              <button
                type="button"
                onClick={() => onDelete(card.id)}
                className={clsx(buttonClass, "hover:text-red-700")}
                aria-label={`Delete ${card.title}`}
                title="Delete"
              >
                <TrashIcon />
              </button>
            </div>
          </div>
          <p className="mt-1 break-words text-sm leading-5 text-[var(--gray-text)]">
            {card.details || "No details yet."}
          </p>
        </>
      )}
    </article>
  );
};
