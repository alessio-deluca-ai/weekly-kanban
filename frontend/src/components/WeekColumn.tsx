import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { DayName } from "@/components/DayName";
import { BlockedNote, dropRingClass } from "@/components/DropHint";
import { KanbanCard } from "@/components/KanbanCard";
import { LinearGroup } from "@/components/LinearGroup";
import type { CalendarEvent } from "@/lib/api";
import { NO_DATE } from "@/lib/week";
import type { WeekPlace } from "@/lib/weekPlaces";

// The cards keep the order of the board, so they never make room for another.
const stayInPlace = () => null;

/** The user's calendar: only text, so nothing to drag, edit or delete. */
const EventText = ({ event }: { event: CalendarEvent }) => (
  <li
    data-testid="event"
    title={event.title}
    className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-2 text-xs text-[var(--text-muted)]"
  >
    <span className="font-semibold">{event.time}</span>{" "}
    <span className="line-clamp-2 break-words">{event.title}</span>
  </li>
);

type WeekColumnProps = WeekPlace & {
  /** Whether the days have their hours under their name, which all make room for. */
  hasLoads: boolean;
  /** The column is read-only while the AI works. */
  isLocked: boolean;
};

/** One day of the week, what is late, or what has no date. All of its height takes a card. */
export const WeekColumn = ({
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
  hasLoads,
  isLocked,
}: WeekColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: place });
  const count = cards.length + tasks.length;
  const isNoDate = place === NO_DATE;
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      aria-current={isToday ? "date" : undefined}
      inert={isLocked}
      data-testid={`week-${place}`}
      className={clsx("flex min-w-0 flex-col", dropRingClass(isOver, blocked))}
    >
      <div
        className={clsx(
          "sticky top-0 z-10 bg-[var(--background)] pb-3",
          isNoDate && "flex items-baseline gap-2",
          hasLoads && "min-h-[64px]"
        )}
      >
        <DayName name={shortTitle} isToday={isToday} load={load} />
        {isNoDate ? (
          <span title="Cards without a date" className="text-sm text-[var(--text-muted)]">
            {count || null}
          </span>
        ) : null}
        {blocked ? <BlockedNote text={blocked} /> : null}
      </div>
      {events.length > 0 ? (
        <ul aria-label="Calendar" className="flex flex-col gap-2 pb-2">
          {events.map((event, index) => (
            <EventText key={index} event={event} />
          ))}
        </ul>
      ) : null}
      {cards.length > 0 ? (
        <div className="flex flex-col gap-2">
          <SortableContext items={cards.map(({ card }) => card.id)} strategy={stayInPlace}>
            {cards.map(({ card, column }) => (
              <KanbanCard
                key={card.id}
                card={card}
                columnTitle={column.title}
                today={lateToday}
                canDrag={canDrag}
                onOpen={onOpenCard}
              />
            ))}
          </SortableContext>
        </div>
      ) : null}
      {tasks.length > 0 ? (
        <div className={cards.length > 0 ? "mt-4" : events.length > 0 ? "mt-2" : undefined}>
          <LinearGroup
            tasks={tasks.map(({ task }) => task)}
            columnTitle={(task) => tasks.find((item) => item.task === task)!.column.title}
            today={lateToday}
          />
        </div>
      ) : null}
      {count === 0 && (isSearching || isNoDate) ? (
        <p className="text-sm text-[var(--text-muted)]">
          {isSearching ? "No matches" : "No cards"}
        </p>
      ) : null}
    </section>
  );
};
