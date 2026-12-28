import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { EditCardForm } from "@/components/EditCardForm";
import { PencilIcon, TrashIcon } from "@/components/icons";
import type { Card, CardFields } from "@/lib/kanban";
import { useFullText } from "@/lib/useFullText";

const buttonClass =
  "rounded-lg bg-[var(--hover)] p-2 text-[var(--text-muted)] transition touch:bg-transparent touch:p-3";

type KanbanCardProps = {
  card: Card;
  /** The board column, shown where the card is not in it. */
  columnTitle?: string;
  /** Whether to show the date, which is not needed on the day itself. */
  hasDate?: boolean;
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
  hasDate = true,
  today,
  canDrag,
  isReadOnly = false,
  onEdit,
  onDelete,
}: KanbanCardProps) => {
  const [isFormOpen, setIsEditing] = useState(false);
  const { isFull, onClick } = useFullText();
  const isEditing = isFormOpen && !isReadOnly;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, disabled: !canDrag });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // The card is not a drag handle while editing, so text can be selected.
  const dragProps = isEditing || !canDrag ? {} : { ...attributes, ...listeners };
  // The keyboard reaches the card also while it cannot be dragged, for its full text.
  const textProps = isEditing
    ? {}
    : { onClick, tabIndex: 0, title: `${card.title}\n\n${card.details}`.trim() };

  const buttons = isReadOnly ? null : (
    // Safari skips buttons and links on Tab, unless they have a tabIndex.
    // Over the card, so nothing moves. On a touch screen CardText keeps room for them.
    <div className="absolute bottom-1 right-1 flex gap-1 rounded-lg bg-[var(--card)] opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 group-focus-visible:opacity-100 touch:bottom-0 touch:right-0 touch:gap-2 touch:bg-transparent touch:opacity-100">
      <button
        type="button"
        tabIndex={0}
        onClick={() => setIsEditing(true)}
        className={clsx(buttonClass, "hover:text-[var(--text)]")}
        aria-label={`Edit ${card.title}`}
        title="Edit"
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        tabIndex={0}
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
        cardClass(columnTitle !== undefined),
        "border-[var(--card-line)] hover:border-[var(--quiet-line)]",
        "transition-[border-color,opacity] duration-150",
        isDragging && "opacity-75 shadow-[var(--shadow)]"
      )}
      {...dragProps}
      {...textProps}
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
            details={card.details}
            columnTitle={columnTitle}
            dueDate={
              card.dueDate && hasDate ? (
                <DueDate day={card.dueDate} today={today} />
              ) : null
            }
            isFull={isFull}
            hasButtons={!isReadOnly}
          />
          {buttons}
        </>
      )}
    </article>
  );
};
