import { useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { NoDateColumn } from "@/components/NoDateColumn";
import { CardLine, CardLinePreview, EventLine, LinearLine } from "@/components/WeekLine";
import { WeekRow } from "@/components/WeekRow";
import type { CalendarEvent, LinearTask } from "@/lib/api";
import { shortDay, weekday } from "@/lib/dates";
import type { BoardData, Column } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
import type { Load } from "@/lib/plan";
import { dropAnimation } from "@/lib/reducedMotion";
import { useDragSensors } from "@/lib/useDragSensors";
import { LATE, NO_DATE, weekDays, weekPlace, whyBlocked } from "@/lib/week";

type WeekViewProps = {
  board: BoardData;
  /** The Linear tasks, none if they are switched off. */
  tasks: LinearTask[];
  isFound: (item: { title: string }) => boolean;
  isSearching: boolean;
  today: string;
  /** The Monday of the week to show. */
  monday: string;
  events: CalendarEvent[];
  /** The board is read-only while the AI works. */
  isLocked: boolean;
  /** The free and planned time of each day while a plan is open, which also locks the
   * cards. */
  loads: Record<string, Load> | null;
  /** The plan, in place of the cards without a date. */
  plan: ReactNode;
  onDate: (cardId: string, dueDate: string | undefined) => void;
  onOpenCard: (cardId: string) => void;
};

/** The week as a list, with the cards that have no date next to it. */
export const WeekView = ({
  board,
  tasks,
  isFound,
  isSearching,
  today,
  monday,
  events,
  isLocked,
  loads,
  plan,
  onDate,
  onOpenCard,
}: WeekViewProps) => {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const sensors = useDragSensors();
  const days = weekDays(monday);
  const isLast = (column: Column) => column === board.columns.at(-1);

  // In the order of the board, from its first column to its last.
  const cardsAt = (place: string) =>
    board.columns
      .flatMap((column) =>
        column.cardIds.map((cardId) => ({ card: board.cards[cardId], column }))
      )
      .filter(
        ({ card, column }) =>
          isFound(card) && weekPlace(card.dueDate, isLast(column), today) === place
      );
  const tasksAt = (place: string) =>
    tasks
      .map((task) => ({ task, column: matchColumn(board.columns, task.state) }))
      .filter(
        ({ task, column }) =>
          isFound(task) && weekPlace(task.dueDate, isLast(column), today) === place
      );

  const activeCard = activeCardId ? board.cards[activeCardId] : null;
  const activeColumn = board.columns.find(
    ({ cardIds }) => activeCardId && cardIds.includes(activeCardId)
  );
  const blockedAt = (place: string) =>
    activeColumn ? whyBlocked(place, isLast(activeColumn)) : null;

  // Only the days and No date are targets, not the cards in them.
  const places = [LATE, ...days, NO_DATE];
  const findPlace: CollisionDetection = (args) =>
    pointerWithin(args).filter(({ id }) => places.includes(id as string));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveCardId(null);
    const cardId = active.id as string;
    const place = over?.id as string | undefined;
    const column = board.columns.find(({ cardIds }) => cardIds.includes(cardId));
    if (!place || !column || whyBlocked(place, isLast(column))) {
      return;
    }
    const dueDate = place === NO_DATE ? undefined : place;
    if (dueDate !== board.cards[cardId].dueDate) {
      onDate(cardId, dueDate);
    }
  };

  const renderRow = (place: string) => {
    const isLate = place === LATE;
    const own = cardsAt(place);
    const linear = tasksAt(place);
    const booked = events.filter(({ day }) => day === place);
    // Late is only there if something is late.
    if (isLate && own.length + linear.length === 0) {
      return null;
    }
    return (
      <WeekRow
        key={place}
        place={place}
        title={isLate ? "Late" : shortDay(place)}
        shortTitle={isLate ? "Late" : `${weekday(place)} ${Number(place.slice(8))}`}
        isToday={place === today}
        load={loads?.[place] ?? null}
        blocked={blockedAt(place)}
      >
        {booked.length > 0 ? (
          <ul aria-label="Calendar">
            {booked.map((event, index) => (
              <EventLine key={index} event={event} />
            ))}
          </ul>
        ) : null}
        {own.map(({ card, column }) => (
          <CardLine
            key={card.id}
            card={card}
            columnTitle={column.title}
            lateToday={isLate ? today : null}
            canDrag={!isSearching && !loads}
            onOpen={onOpenCard}
          />
        ))}
        {linear.map(({ task, column }) => (
          <LinearLine
            key={task.identifier}
            task={task}
            columnTitle={column.title}
            lateToday={isLate ? today : null}
          />
        ))}
        {own.length + linear.length + booked.length === 0 ? (
          <p className="py-1 text-sm text-[var(--text-muted)]">
            {isSearching ? "No matches" : "Nothing planned"}
          </p>
        ) : null}
      </WeekRow>
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findPlace}
      onDragStart={({ active }) => setActiveCardId(active.id as string)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCardId(null)}
    >
      <div className="no-scrollbar grid flex-1 content-start gap-8 px-4 pb-6 pt-2 sm:min-h-0 sm:overflow-y-auto sm:px-8 xl:grid-cols-[minmax(0,1fr)_380px] xl:content-stretch">
        <section
          aria-label="Week"
          inert={isLocked}
          className={clsx("min-w-0 transition-opacity", isLocked && "opacity-75")}
        >
          {[LATE, ...days].map(renderRow)}
        </section>
        {plan ?? (
          <NoDateColumn
            cards={cardsAt(NO_DATE)}
            tasks={tasksAt(NO_DATE)}
            blocked={blockedAt(NO_DATE)}
            isSearching={isSearching}
            isLocked={isLocked}
            onOpenCard={onOpenCard}
          />
        )}
      </div>
      <DragOverlay dropAnimation={dropAnimation()}>
        {activeCard && activeColumn ? (
          activeCard.dueDate ? (
            <CardLinePreview card={activeCard} columnTitle={activeColumn.title} />
          ) : (
            <KanbanCardPreview
              card={activeCard}
              columnTitle={activeColumn.title}
              today={null}
            />
          )
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
