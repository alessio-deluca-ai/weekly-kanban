import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { formatMinutes, type Load } from "@/lib/plan";

/** The edge of a place under a dragged card: red if the card cannot go there. */
export const dropRingClass = (isOver: boolean, blocked: string | null) =>
  isOver && `rounded-lg ring-2 ${blocked ? "ring-[var(--error)]" : "ring-[var(--accent)]"}`;

/** Why a card cannot be dropped here. Over the place, so nothing moves during a drag. */
export const BlockedNote = ({ text }: { text: string }) => (
  <p className="absolute right-0 top-0 z-10 rounded-lg bg-[var(--panel)] p-2 text-xs font-semibold text-[var(--error)]">
    {text}
  </p>
);

const DayLoad = ({ load }: { load: Load }) => (
  <dl
    className={clsx(
      "grid grid-cols-[auto_1fr] gap-x-1 whitespace-nowrap text-xs",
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
);

type WeekRowProps = {
  /** "late" or a day. */
  place: string;
  title: string;
  /** The title on the screen, shorter as the month is above the week. */
  shortTitle: string;
  isToday: boolean;
  /** The free and planned time of a day that is being planned. */
  load: Load | null;
  /** Why the card being dragged cannot be dropped here, or null if it can. */
  blocked: string | null;
  children: ReactNode;
};

/** One day of the week, or what is late: the name on the left, one line for each thing. */
export const WeekRow = ({
  place,
  title,
  shortTitle,
  isToday,
  load,
  blocked,
  children,
}: WeekRowProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: place });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      aria-current={isToday ? "date" : undefined}
      data-testid={`week-${place}`}
      className={clsx(
        "relative grid min-h-[52px] border-t border-[var(--row-line)] py-3 sm:grid-cols-[120px_minmax(0,1fr)]",
        dropRingClass(isOver, blocked)
      )}
    >
      <div className="py-1">
        <h3
          className={clsx(
            "whitespace-nowrap text-sm font-semibold",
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
        {load ? <DayLoad load={load} /> : null}
      </div>
      {blocked ? <BlockedNote text={blocked} /> : null}
      <div className="min-w-0">
        {children}
      </div>
    </section>
  );
};
