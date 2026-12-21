import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
};

export const KanbanCardPreview = ({ card }: KanbanCardPreviewProps) => (
  <article className="rounded-xl border border-[var(--stroke)] bg-white p-3 shadow-[0_18px_32px_rgba(3,33,71,0.16)]">
    <h4 className="break-words font-display text-[15px] font-semibold leading-snug text-[var(--navy-dark)]">
      {card.title}
    </h4>
    <p className="mt-1 break-words text-sm leading-5 text-[var(--gray-text)]">
      {card.details || "No details yet."}
    </p>
  </article>
);
