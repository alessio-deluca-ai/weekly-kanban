import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { DueDate } from "@/components/DueDate";
import { EditCardForm } from "@/components/EditCardForm";
import { PencilIcon, TrashIcon } from "@/components/icons";
import type { Card, CardFields } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  /** The board column, shown where the card is not in it. */
  columnTitle?: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
  canDrag: boolean;
  /** Whether the card cannot be edited or deleted for now. */
  isReadOnly?: boolean;
  onEdit: (cardId: string, fields: CardFields) => void;
  onDelete: (cardId: string) => void;
};

const buttonClass =
  "rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--hover)]";

export const KanbanCard = ({
  card,
  columnTitle,
  today,
  canDrag,
  isReadOnly = false,
  onEdit,
  onDelete,
}: KanbanCardProps) => {
  const [isFormOpen, setIsEditing] = useState(false);
  const isEditing = isFormOpen && !isReadOnly;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, disabled: !canDrag });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // The card is not a drag handle while editing, so text can be selected.
  const dragProps = isEditing || !canDrag ? {} : { ...attributes, ...listeners };

  // In the slim columns of the week, the buttons go below the text.
  const isSlim = columnTitle !== undefined;
  const buttons = isReadOnly ? null : (
    <div className="-mr-1.5 -mt-1 flex shrink-0">
      <button
        type="button"
        onClick={() => setIsEditing(true)}
        className={clsx(buttonClass, "hover:text-[var(--text)]")}
        aria-label={`Edit ${card.title}`}
        title="Edit"
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        onClick={() => onDelete(card.id)}
        className={clsx(buttonClass, "hover:text-[var(--error)]")}
        aria-label={`Delete ${card.title}`}
        title="Delete"
      >
        <TrashIcon />
      </button>
    </div>
  );

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={clsx(
        "rounded-xl border border-[var(--line)] bg-[var(--card)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]",
        "transition-all duration-150",
        isSlim ? "p-2" : "p-3",
        isDragging && "opacity-75 shadow-[var(--shadow)]"
      )}
      {...dragProps}
      data-testid={`card-${card.id}`}
    >
      {isEditing ? (
        <EditCardForm
          card={card}
          onSave={(fields) => {
            onEdit(card.id, fields);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          <div className="flex items-start gap-1">
            <h4
              className={clsx(
                "min-w-0 flex-1 break-words font-display font-semibold leading-snug text-[var(--text)]",
                isSlim ? "text-[13px]" : "text-[15px]"
              )}
            >
              {card.title}
            </h4>
            {isSlim ? null : buttons}
          </div>
          <p
            className={clsx(
              "mt-1 break-words text-[var(--text-muted)]",
              isSlim ? "text-xs" : "text-sm leading-5"
            )}
          >
            {card.details || "No details yet."}
          </p>
          {columnTitle ? (
            <p className="mt-1 text-xs text-[var(--text-muted)]">Column: {columnTitle}</p>
          ) : null}
          {card.dueDate ? <DueDate day={card.dueDate} today={today} /> : null}
          {isSlim && buttons ? <div className="mt-1">{buttons}</div> : null}
        </>
      )}
    </article>
  );
};
