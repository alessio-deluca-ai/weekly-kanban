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
  /** The title on the screen, shorter as the month is above the week. */
  shortTitle: string;
  isToday: boolean;
  /** A strip with only its title, which still takes a drop. */
  isNarrow: boolean;
  /** The free and planned time of a day that is being planned. */
  load: Load | null;
  /** Whether a plan is open, so all columns keep the same height for the times. */
  isPlanning: boolean;
  events: CalendarEvent[];
  count: number;
  cardIds: string[];
  /** Why the card being dragged cannot be dropped here, or null if it can. */
  blocked: string | null;
  isSearching: boolean;
  children: ReactNode;
};

// The cards of a day keep the order of the board, so they never make room for another.
const stayInPlace = () => null;

export const WeekColumn = ({
  place,
  title,
  shortTitle,
  isToday,
  isNarrow,
  load,
  isPlanning,
  events,
  count,
  cardIds,
  blocked,
  isSearching,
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
        "flex min-w-0 flex-col rounded-2xl bg-[var(--panel)] py-2 pl-2 transition",
        isNarrow
          ? "pr-2 sm:overflow-hidden sm:[writing-mode:vertical-rl]"
          : // Slim, but with room for the form while a card is edited.
            "pr-1 sm:min-w-[132px] sm:has-[form]:min-w-[208px]",
        isOver && !blocked && "ring-2 ring-[var(--accent)]",
        isOver && blocked && "ring-2 ring-[var(--error)]"
      )}
    >
      <div
        className={clsx(
          "flex items-center gap-1 px-1",
          isNarrow ? "sm:py-1" : "pb-1"
        )}
      >
        <h3
          className={clsx(
            "flex-auto whitespace-nowrap text-sm font-semibold",
            isToday ? "text-[var(--accent)]" : "text-[var(--text)]"
          )}
        >
          {shortTitle}
          {isToday ? (
            <>
              {" "}
              &middot; <span>today</span>
            </>
          ) : null}
        </h3>
        <span
          title="Cards in this column"
          className="text-sm text-[var(--text-muted)]"
        >
          {count || null}
        </span>
      </div>
      {load ? (
        <dl
          className={clsx(
            "grid grid-cols-[auto_1fr] gap-x-1 min-h-[40px] whitespace-nowrap px-1 py-1 text-xs",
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
      ) : isPlanning && !isNarrow ? (
        <div className="min-h-[40px] max-sm:hidden" />
      ) : null}
      {blocked ? (
        <p className="px-1 pt-2 text-xs font-semibold text-[var(--error)]">{blocked}</p>
      ) : null}
      <div
        className={clsx(
          "relative mt-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto [scrollbar-gutter:stable] py-1 pr-1",
          isNarrow && "sm:hidden"
        )}
      >
        {events.length > 0 ? <CalendarEvents events={events} /> : null}
        <SortableContext items={cardIds} strategy={stayInPlace}>
          {children}
        </SortableContext>
        {count === 0 ? (
          <p className={clsx("px-1 py-2 text-xs text-[var(--text-muted)]", !isSearching && "sr-only")}>
            {isSearching ? "No matches" : "No cards"}
          </p>
        ) : null}
      </div>
    </section>
  );
};
