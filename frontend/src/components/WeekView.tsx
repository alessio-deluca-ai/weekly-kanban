import { useState, type CSSProperties } from "react";
import clsx from "clsx";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { KanbanCard } from "@/components/KanbanCard";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { LinearCard } from "@/components/LinearCard";
import { WeekColumn } from "@/components/WeekColumn";
import { WeekNavigation } from "@/components/WeekNavigation";
import type { CalendarEvent, LinearTask } from "@/lib/api";
import { formatDay, shortDay, weekday } from "@/lib/dates";
import type { BoardData, CardFields, Column } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
import type { Load } from "@/lib/plan";
import { dropAnimation } from "@/lib/reducedMotion";
import { useDragSensors } from "@/lib/useDragSensors";
import {
  addDays,
  LATE,
  mondayOf,
  NO_DATE,
  weekDays,
  weekPlace,
  whyBlocked,
} from "@/lib/week";

type WeekViewProps = {
  board: BoardData;
  /** The Linear tasks, none if they are switched off. */
  tasks: LinearTask[];
  isFound: (item: { title: string }) => boolean;
  isSearching: boolean;
  today: string;
  /** The Monday of the week to show. */
  monday: string;
  onMonday: (monday: string) => void;
  events: CalendarEvent[];
  /** The board is read-only while the AI works. */
  isLocked: boolean;
  /** The free and planned time of each day while a plan is open, which also locks the
   * cards. */
  loads: Record<string, Load> | null;
  onEditCard: (cardId: string, fields: CardFields) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
};

export const WeekView = ({
  board,
  tasks,
  isFound,
  isSearching,
  today,
  monday,
  onMonday,
  events,
  isLocked,
  loads,
  onEditCard,
  onDeleteCard,
}: WeekViewProps) => {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const sensors = useDragSensors();

  const thisMonday = mondayOf(today);
  const days = weekDays(monday);
  const places = [
    { place: LATE, title: "Late", shortTitle: "Late" },
    ...days.map((day) => ({
      place: day,
      title: shortDay(day),
      shortTitle: `${weekday(day)} ${Number(day.slice(8))}`,
    })),
    { place: NO_DATE, title: "No date", shortTitle: "No date" },
  ];

  const isLast = (column: Column) => column === board.columns.at(-1);
  // In the order of the board, from its first column to its last.
  const cards = board.columns
    .flatMap((column) =>
      column.cardIds.map((cardId) => ({ card: board.cards[cardId], column }))
    )
    .filter(({ card }) => isFound(card));
  const linearCards = tasks
    .filter(isFound)
    .map((task) => ({ task, column: matchColumn(board.columns, task.state) }));

  const activeCard = activeCardId ? board.cards[activeCardId] : null;
  const activeColumn = board.columns.find(
    ({ cardIds }) => activeCardId && cardIds.includes(activeCardId)
  );

  // Only the columns are targets, not the cards in them.
  const findColumn: CollisionDetection = (args) =>
    pointerWithin(args).filter(({ id }) => places.some(({ place }) => place === id));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveCardId(null);
    const cardId = active.id as string;
    const place = over?.id as string | undefined;
    const column = board.columns.find(({ cardIds }) => cardIds.includes(cardId));
    if (!place || !column || whyBlocked(place, isLast(column))) {
      return;
    }
    const card = board.cards[cardId];
    const dueDate = place === NO_DATE ? undefined : place;
    if (dueDate !== card.dueDate) {
      onEditCard(cardId, { title: card.title, details: card.details, dueDate });
    }
  };

  const columns = places.map(({ place, title, shortTitle }) => ({
    place,
    title,
    shortTitle,
    own: cards.filter(
      ({ card, column }) => weekPlace(card.dueDate, isLast(column), today) === place
    ),
    linear: linearCards.filter(
      ({ task, column }) => weekPlace(task.dueDate, isLast(column), today) === place
    ),
  }));
  // Late and No date only take room if they have cards.
  const isNarrow = ({ place, own, linear }: (typeof columns)[number]) =>
    (place === LATE || place === NO_DATE) && own.length + linear.length === 0;
  const widths = columns
    .map((column) => (isNarrow(column) ? "2.75rem" : "minmax(auto,1fr)"))
    .join(" ");

  return (
    <>
      <WeekNavigation
        title={`${formatDay(days[0])} to ${formatDay(days[6])}`}
        isThisWeek={monday === thisMonday}
        onBefore={() => onMonday(addDays(monday, -7))}
        onAfter={() => onMonday(addDays(monday, 7))}
        onThisWeek={() => onMonday(thisMonday)}
        isLocked={isLocked || loads !== null}
      />
      <DndContext
        sensors={sensors}
        collisionDetection={findColumn}
        onDragStart={({ active }) => setActiveCardId(active.id as string)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveCardId(null)}
      >
        <section
          aria-label="Week"
          inert={isLocked}
          style={{ "--week-columns": widths } as CSSProperties}
          className={clsx(
            "grid flex-1 gap-2 px-4 pb-4 pt-3 transition-opacity",
            "sm:min-h-0 sm:grid-cols-[var(--week-columns)] sm:grid-rows-[minmax(0,1fr)] sm:overflow-x-auto",
            isLocked && "opacity-75"
          )}
        >
          {columns.map((shown) => {
            const { place, title, shortTitle, own, linear } = shown;
            return (
              <WeekColumn
                key={place}
                place={place}
                title={title}
                shortTitle={shortTitle}
                isToday={place === today}
                isNarrow={isNarrow(shown)}
                load={loads?.[place] ?? null}
                isPlanning={loads !== null}
                events={events.filter(({ day }) => day === place)}
                count={own.length + linear.length}
                cardIds={own.map(({ card }) => card.id)}
                blocked={
                  activeColumn ? whyBlocked(place, isLast(activeColumn)) : null
                }
                isSearching={isSearching}
              >
                {own.map(({ card, column }) => (
                  <KanbanCard
                    key={`${card.id}:${card.title}:${card.details}:${card.dueDate}`}
                    card={card}
                    columnTitle={column.title}
                    hasDate={place === LATE}
                    today={isLast(column) ? null : today}
                    canDrag={!isSearching && !loads}
                    isReadOnly={loads !== null}
                    onEdit={onEditCard}
                    onDelete={(cardId) => onDeleteCard(column.id, cardId)}
                  />
                ))}
                {linear.map(({ task, column }) => (
                  <LinearCard
                    key={task.identifier}
                    task={task}
                    columnTitle={column.title}
                    hasDate={place === LATE}
                    today={isLast(column) ? null : today}
                  />
                ))}
              </WeekColumn>
            );
          })}
        </section>
        <DragOverlay dropAnimation={dropAnimation()}>
          {activeCard && activeColumn ? (
            <KanbanCardPreview
              card={activeCard}
              columnTitle={activeColumn.title}
              hasDate={false}
              today={isLast(activeColumn) ? null : today}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
};
