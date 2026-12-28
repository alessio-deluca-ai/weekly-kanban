import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { EditCardForm } from "@/components/EditCardForm";
import { PencilIcon, TrashIcon } from "@/components/icons";
import { iconButtonClass } from "@/components/styles";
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

  const buttons = isReadOnly ? null : (
    // Their icons end where the text of the card ends.
    <div
      className={clsx(
        "absolute flex max-sm:gap-2",
        columnTitle
          ? "-bottom-1 -right-1 sm:bottom-0 sm:right-0"
          : "bottom-0 right-0 sm:bottom-1 sm:right-1"
      )}
    >
      <button
        type="button"
        onClick={() => setIsEditing(true)}
        className={clsx(iconButtonClass, "hover:text-[var(--text)]")}
        aria-label={`Edit ${card.title}`}
        title="Edit"
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        onClick={() => onDelete(card.id)}
        className={clsx(iconButtonClass, "hover:text-[var(--error)]")}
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
        cardClass(columnTitle !== undefined),
        "border-[var(--line)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]",
        "transition-[box-shadow,opacity] duration-150",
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
          <CardText
            title={card.title}
            details={card.details || "No details yet."}
            columnTitle={columnTitle}
            footer={card.dueDate ? <DueDate day={card.dueDate} today={today} /> : null}
            hasButtons={!isReadOnly}
          />
          {buttons}
        </>
      )}
    </article>
  );
};
