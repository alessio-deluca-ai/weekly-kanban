import { DueDate } from "@/components/DueDate";
import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
  today: string | null;
};

export const KanbanCardPreview = ({ card, today }: KanbanCardPreviewProps) => (
  <article className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow)]">
    <h4 className="break-words font-display text-[15px] font-semibold leading-snug text-[var(--text)]">
      {card.title}
    </h4>
    <p className="mt-1 break-words text-sm leading-5 text-[var(--text-muted)]">
      {card.details || "No details yet."}
    </p>
    {card.dueDate ? <DueDate day={card.dueDate} today={today} /> : null}
  </article>
);
