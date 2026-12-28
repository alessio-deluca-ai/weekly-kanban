import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import type { ReactNode } from "react";
import { CalendarEvents } from "@/components/CalendarEvents";
import type { CalendarEvent } from "@/lib/api";
import { formatMinutes, type Load } from "@/lib/plan";

type WeekColumnProps = {
  /** "late", "none" or a day. */
  place: string;
  title: string;
  isToday: boolean;
  /** A strip with only its title, which still takes a drop. */
  isNarrow: boolean;
  /** The free and planned time, while a plan is open. */
  load: Load | null;
  events: CalendarEvent[];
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
  isNarrow,
  load,
  events,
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
        "flex min-w-0 flex-col rounded-2xl bg-[var(--panel)] p-2 transition",
        isNarrow
          ? "sm:overflow-hidden sm:[writing-mode:vertical-rl]"
          : // Slim, but with room for the form while a card is edited.
            "sm:min-w-[132px] sm:has-[form]:min-w-[208px]",
        isOver && !blocked && "ring-2 ring-[var(--accent)]",
        isOver && blocked && "ring-2 ring-[var(--error)]"
      )}
    >
      <div
        className={clsx(
          "flex flex-wrap items-center gap-x-1 gap-y-1 px-1",
          isNarrow ? "sm:py-1" : "border-b-2 border-[var(--line)] pb-2"
        )}
      >
        <h3 className="flex-auto whitespace-nowrap font-display text-sm font-semibold text-[var(--text)]">
          {title}
        </h3>
        <span
          title="Cards in this column"
          className="rounded-full bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]"
        >
          {count}
        </span>
        {isToday ? (
          <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-semibold text-[var(--on-accent)]">
            Today
          </span>
        ) : null}
      </div>
      {load ? (
        <dl
          className={clsx(
            "grid grid-cols-[auto_1fr] gap-x-1 whitespace-nowrap border-b border-[var(--line)] px-1 py-1.5 text-xs",
            load.planned > load.free
              ? "font-semibold text-[var(--error)]"
              : "text-[var(--text-muted)]"
          )}
        >
          <dt>Free</dt>
          <dd>{formatMinutes(load.free)}</dd>
          <dt>Planned</dt>
          <dd>{formatMinutes(load.planned)}</dd>
        </dl>
      ) : null}
      {blocked ? (
        <p className="px-1 pt-2 text-xs font-semibold text-[var(--error)]">{blocked}</p>
      ) : null}
      <div
        className={clsx(
          "mt-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto py-1",
          isNarrow && "sm:hidden"
        )}
      >
        {events.length > 0 ? <CalendarEvents events={events} /> : null}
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
