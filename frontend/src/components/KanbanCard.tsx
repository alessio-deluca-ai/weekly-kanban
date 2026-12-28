import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { CardText, ringClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { OpenCardButton } from "@/components/OpenCardButton";
import type { Card } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  /** The board column, shown where the card is not in it. */
  columnTitle?: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
  canDrag: boolean;
  /** Whether a card from another column would land above this one. */
  isLanding?: boolean;
  onOpen: (cardId: string) => void;
};

export const KanbanCard = ({
  card,
  columnTitle,
  today,
  canDrag,
  isLanding = false,
  onOpen,
}: KanbanCardProps) => {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: !canDrag,
  });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx(
        ringClass,
        "rounded-lg bg-[var(--card)] p-3 hover:bg-[var(--card-hover)]",
        isDragging && "opacity-50",
        isLanding &&
          "before:absolute before:inset-x-0 before:-top-1 before:h-[2px] before:-translate-y-1/2 before:bg-[var(--accent)]"
      )}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <CardText
        title={<OpenCardButton card={card} isCut onOpen={onOpen} />}
        parts={[
          columnTitle,
          card.dueDate ? <DueDate day={card.dueDate} today={today} isShort /> : null,
        ]}
      />
    </article>
  );
};
