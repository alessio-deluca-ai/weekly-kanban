import { useState, type CSSProperties, type ReactNode } from "react";
import clsx from "clsx";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { WeekColumn } from "@/components/WeekColumn";
import { CardLinePreview } from "@/components/WeekLine";
import { WeekRow } from "@/components/WeekRow";
import type { CalendarEvent, LinearTask } from "@/lib/api";
import { shortDay, weekday } from "@/lib/dates";
import type { BoardData, Column } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
import type { Load } from "@/lib/plan";
import { dropAnimation } from "@/lib/reducedMotion";
import { useDragSensors } from "@/lib/useDragSensors";
import type { WeekLayout } from "@/lib/useView";
import { LATE, NO_DATE, weekDays, weekPlace, whyBlocked } from "@/lib/week";
import type { WeekPlace } from "@/lib/weekPlaces";

type WeekViewProps = {
  layout: WeekLayout;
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

/** The week as seven columns or as a list, with the cards that have no date next to it. */
export const WeekView = ({
  layout,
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
  const isActiveLate =
    activeCard &&
    activeColumn &&
    weekPlace(activeCard.dueDate, isLast(activeColumn), today) === LATE;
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

  const placeOf = (place: string): WeekPlace => {
    const isDay = days.includes(place);
    const name = place === LATE ? "Late" : "No date";
    return {
      place,
      title: isDay ? shortDay(place) : name,
      shortTitle: isDay ? `${weekday(place)} ${Number(place.slice(8))}` : name,
      isToday: place === today,
      lateToday: place === LATE ? today : null,
      cards: cardsAt(place),
      tasks: tasksAt(place),
      events: events.filter(({ day }) => day === place),
      load: loads?.[place] ?? null,
      blocked: blockedAt(place),
      canDrag: !isSearching && !loads,
      isSearching,
      onOpenCard,
    };
  };

  // Late is only there if something is late.
  const shown = [LATE, ...days]
    .map(placeOf)
    .filter(({ place, cards, tasks }) => place !== LATE || cards.length + tasks.length > 0);
  const isList = layout === "list";
  const columnProps = { hasLoads: loads !== null, isLocked };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findPlace}
      onDragStart={({ active }) => setActiveCardId(active.id as string)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCardId(null)}
    >
      {/* The same elements in both layouts, so an open plan stays as it is. */}
      <div
        style={{ "--places": shown.length } as CSSProperties}
        className={clsx(
          "no-scrollbar grid flex-1 px-4 pb-6 pt-2 sm:min-h-0 sm:overflow-auto sm:px-8",
          isList
            ? "content-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px] xl:content-stretch"
            : // The days share the width, and scroll sideways at their minimum width.
              "gap-6 sm:grid-flow-col sm:grid-cols-[repeat(var(--places),minmax(116px,1fr))] sm:grid-rows-[1fr] sm:gap-4 2xl:gap-6",
          !isList &&
            (plan
              ? "xl:auto-cols-[320px] 2xl:auto-cols-[380px]"
              : "sm:auto-cols-[minmax(145px,1.25fr)]")
        )}
      >
        <section
          aria-label="Week"
          inert={isLocked}
          className={clsx(
            "min-w-0 transition-opacity",
            !isList &&
              "grid gap-6 sm:col-span-(--places) sm:grid-cols-subgrid sm:gap-4 2xl:gap-6",
            isLocked && "opacity-75"
          )}
        >
          {shown.map((item) =>
            isList ? (
              <WeekRow key={item.place} {...item} />
            ) : (
              <WeekColumn key={item.place} {...item} {...columnProps} />
            )
          )}
        </section>
        {plan ?? <WeekColumn {...placeOf(NO_DATE)} {...columnProps} />}
      </div>
      <DragOverlay dropAnimation={dropAnimation()}>
        {activeCard && activeColumn ? (
          isList && activeCard.dueDate ? (
            <CardLinePreview card={activeCard} columnTitle={activeColumn.title} />
          ) : (
            <KanbanCardPreview
              card={activeCard}
              columnTitle={activeColumn.title}
              today={isActiveLate ? today : null}
            />
          )
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
