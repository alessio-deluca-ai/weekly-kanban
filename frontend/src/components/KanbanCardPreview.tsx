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
  <article className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow)]">
    <h4 className="break-words font-display text-[15px] font-semibold leading-snug text-[var(--text)]">
      {card.title}
    </h4>
    <p className="mt-1 break-words text-sm leading-5 text-[var(--text-muted)]">
      {card.details || "No details yet."}
    </p>
    {columnTitle ? (
      <p className="mt-1 text-xs text-[var(--text-muted)]">Column: {columnTitle}</p>
    ) : null}
    {card.dueDate ? <DueDate day={card.dueDate} today={today} /> : null}
  </article>
);
