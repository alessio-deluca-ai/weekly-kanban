import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
  columnTitle?: string;
  hasDate?: boolean;
  today: string | null;
};

export const KanbanCardPreview = ({
  card,
  columnTitle,
  hasDate = true,
  today,
}: KanbanCardPreviewProps) => (
  <article
    className={clsx(
      cardClass(columnTitle !== undefined),
      "border-[var(--quiet-line)] shadow-[var(--shadow)]"
    )}
  >
    <CardText
      title={card.title}
      details={card.details}
      columnTitle={columnTitle}
      dueDate={
        card.dueDate && hasDate ? <DueDate day={card.dueDate} today={today} /> : null
      }
    />
  </article>
);
