import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import type { ReactNode } from "react";

type WeekColumnProps = {
  /** "late", "none" or a day. */
  place: string;
  title: string;
  isToday: boolean;
  count: number;
  cardIds: string[];
  /** Why the card being dragged cannot be dropped here, or null if it can. */
  blocked: string | null;
  emptyText: string;
  children: ReactNode;
};

// The cards of a day keep the order of the board, so they never make room for another.
const stayInPlace = () => null;

export const WeekColumn = ({
  place,
  title,
  isToday,
  count,
  cardIds,
  blocked,
  emptyText,
  children,
}: WeekColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: place });

  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      aria-current={isToday ? "date" : undefined}
      data-testid={`week-${place}`}
      className={clsx(
        "flex min-w-0 flex-col rounded-2xl bg-[var(--panel)] p-3 transition",
        isOver && !blocked && "ring-2 ring-[var(--accent)]",
        isOver && blocked && "ring-2 ring-[var(--error)]"
      )}
    >
      <div className="flex items-center gap-2 border-b-2 border-[var(--line)] pb-2">
        <h3 className="min-w-0 flex-1 font-display text-[15px] font-semibold text-[var(--text)]">
          {title}
        </h3>
        {isToday ? (
          <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-semibold text-[var(--on-accent)]">
            Today
          </span>
        ) : null}
        <span
          title="Cards in this column"
          className="rounded-full bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]"
        >
          {count}
        </span>
      </div>
      {blocked ? (
        <p className="mt-2 text-xs font-semibold text-[var(--error)]">{blocked}</p>
      ) : null}
      <div className="-mx-1 mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
        <SortableContext items={cardIds} strategy={stayInPlace}>
          {children}
        </SortableContext>
        {count === 0 ? (
          <p className="px-1 py-4 text-center text-sm text-[var(--text-muted)]">
            {emptyText}
          </p>
        ) : null}
      </div>
    </section>
  );
};
