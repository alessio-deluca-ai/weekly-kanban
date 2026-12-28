import { useState } from "react";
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
import type { LinearTask } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import type { BoardData, CardFields, Column } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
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

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type WeekViewProps = {
  board: BoardData;
  /** The Linear tasks, none if they are switched off. */
  tasks: LinearTask[];
  isFound: (item: { title: string }) => boolean;
  isSearching: boolean;
  today: string;
  /** The board is read-only while the AI works. */
  isLocked: boolean;
  onEditCard: (cardId: string, fields: CardFields) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
};

export const WeekView = ({
  board,
  tasks,
  isFound,
  isSearching,
  today,
  isLocked,
  onEditCard,
  onDeleteCard,
}: WeekViewProps) => {
  // No choice means the week of today, also after midnight on Sunday.
  const [chosenMonday, setChosenMonday] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const sensors = useDragSensors();

  const thisMonday = mondayOf(today);
  const monday = chosenMonday ?? thisMonday;
  const days = weekDays(monday);
  const places = [
    { place: LATE, title: "Late" },
    ...days.map((day, index) => ({
      place: day,
      title: `${WEEKDAYS[index]} ${formatDay(day).replace(/ \d+$/, "")}`,
    })),
    { place: NO_DATE, title: "No date" },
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

  const showWeek = (next: string) =>
    setChosenMonday(next === thisMonday ? null : next);

  return (
    <>
      <WeekNavigation
        title={`${formatDay(days[0])} to ${formatDay(days[6])}`}
        isThisWeek={monday === thisMonday}
        onBefore={() => showWeek(addDays(monday, -7))}
        onAfter={() => showWeek(addDays(monday, 7))}
        onThisWeek={() => setChosenMonday(null)}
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
          className={clsx(
            "grid flex-1 gap-3 p-4 transition-opacity",
            "sm:min-h-0 sm:auto-cols-[minmax(208px,1fr)] sm:grid-flow-col sm:grid-rows-[minmax(0,1fr)] sm:overflow-x-auto",
            isLocked && "opacity-75"
          )}
        >
          {places.map(({ place, title }) => {
            const own = cards.filter(
              ({ card, column }) =>
                weekPlace(card.dueDate, isLast(column), today) === place
            );
            const linear = linearCards.filter(
              ({ task, column }) =>
                weekPlace(task.dueDate, isLast(column), today) === place
            );
            return (
              <WeekColumn
                key={place}
                place={place}
                title={title}
                isToday={place === today}
                count={own.length + linear.length}
                cardIds={own.map(({ card }) => card.id)}
                blocked={
                  activeColumn ? whyBlocked(place, isLast(activeColumn)) : null
                }
                emptyText={isSearching ? "No matches" : "No cards"}
              >
                {own.map(({ card, column }) => (
                  <KanbanCard
                    key={`${card.id}:${card.title}:${card.details}:${card.dueDate}`}
                    card={card}
                    columnTitle={column.title}
                    today={isLast(column) ? null : today}
                    canDrag={!isSearching}
                    onEdit={onEditCard}
                    onDelete={(cardId) => onDeleteCard(column.id, cardId)}
                  />
                ))}
                {linear.map(({ task, column }) => (
                  <LinearCard
                    key={task.identifier}
                    task={task}
                    columnTitle={column.title}
                    today={isLast(column) ? null : today}
                  />
                ))}
              </WeekColumn>
            );
          })}
        </section>
        <DragOverlay>
          {activeCard && activeColumn ? (
            <KanbanCardPreview
              card={activeCard}
              columnTitle={activeColumn.title}
              today={isLast(activeColumn) ? null : today}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
};
