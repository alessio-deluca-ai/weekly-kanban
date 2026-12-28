import { CardText } from "@/components/CardText";
import { dateAndColumn } from "@/components/DueDate";
import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
  columnTitle?: string;
  today: string | null;
};

/** The copy of a card that follows the mouse. */
export const KanbanCardPreview = ({ card, columnTitle, today }: KanbanCardPreviewProps) => (
  <article className="rounded-lg bg-[var(--card-hover)] p-3 shadow-[var(--shadow)]">
    <CardText
      title={<span className="line-clamp-2 break-words">{card.title}</span>}
      details={card.details}
      parts={dateAndColumn(card.dueDate, today, columnTitle)}
    />
  </article>
);
