import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
};

export const KanbanCardPreview = ({ card }: KanbanCardPreviewProps) => (
  <article className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow)]">
    <h4 className="break-words font-display text-[15px] font-semibold leading-snug text-[var(--text)]">
      {card.title}
    </h4>
    <p className="mt-1 break-words text-sm leading-5 text-[var(--text-muted)]">
      {card.details || "No details yet."}
    </p>
  </article>
);
