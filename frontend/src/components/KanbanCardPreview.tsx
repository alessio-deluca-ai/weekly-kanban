import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
  columnTitle?: string;
  today: string | null;
};

export const KanbanCardPreview = ({
  card,
  columnTitle,
  today,
}: KanbanCardPreviewProps) => (
  <article
    className={clsx(
      cardClass(columnTitle !== undefined),
      "border-[var(--line)] shadow-[var(--shadow)]"
    )}
  >
    <CardText
      title={card.title}
      details={card.details || "No details yet."}
      columnTitle={columnTitle}
      footer={card.dueDate ? <DueDate day={card.dueDate} today={today} /> : null}
    />
  </article>
);
