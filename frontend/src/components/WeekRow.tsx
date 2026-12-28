import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { DayName } from "@/components/DayName";
import { BlockedNote, dropRingClass } from "@/components/DropHint";
import { CardLine, EventLine, LinearLine } from "@/components/WeekLine";
import type { WeekPlace } from "@/lib/weekPlaces";

/** One day of the week, or what is late: the name on the left, one line for each thing. */
export const WeekRow = ({
  place,
  title,
  shortTitle,
  isToday,
  lateToday,
  cards,
  tasks,
  events,
  load,
  blocked,
  canDrag,
  isSearching,
  onOpenCard,
}: WeekPlace) => {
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
        <DayName name={shortTitle} isToday={isToday} load={load} />
      </div>
      {blocked ? <BlockedNote text={blocked} /> : null}
      <div className="min-w-0">
        {events.length > 0 ? (
          <ul aria-label="Calendar">
            {events.map((event, index) => (
              <EventLine key={index} event={event} />
            ))}
          </ul>
        ) : null}
        {cards.map(({ card, column }) => (
          <CardLine
            key={card.id}
            card={card}
            columnTitle={column.title}
            lateToday={lateToday}
            canDrag={canDrag}
            onOpen={onOpenCard}
          />
        ))}
        {tasks.map(({ task, column }) => (
          <LinearLine
            key={task.identifier}
            task={task}
            columnTitle={column.title}
            lateToday={lateToday}
          />
        ))}
        {cards.length + tasks.length + events.length === 0 ? (
          <p className="py-1 text-sm text-[var(--text-muted)]">
            {isSearching ? "No matches" : "Nothing planned"}
          </p>
        ) : null}
      </div>
    </section>
  );
};
