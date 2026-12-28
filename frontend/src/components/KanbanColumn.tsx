import { useDndContext, useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ColumnTitle } from "@/components/ColumnTitle";
import { KanbanCard } from "@/components/KanbanCard";
import { LinearGroup } from "@/components/LinearGroup";
import { NewCardForm } from "@/components/NewCardForm";
import type { LinearTask } from "@/lib/api";
import type { Card, CardFields, Column } from "@/lib/kanban";

type KanbanColumnProps = {
  column: Column;
  /** The cards to show, which are fewer than the column has during a search. */
  cards: Card[];
  tasks: LinearTask[];
  today: string | null;
  isSearching: boolean;
  onRename: (columnId: string, title: string) => void;
  onAddCard: (columnId: string, fields: CardFields) => void;
  onOpenCard: (cardId: string) => void;
};

/** A column without a box. All of its height takes a dropped card. */
export const KanbanColumn = ({
  column,
  cards,
  tasks,
  today,
  isSearching,
  onRename,
  onAddCard,
  onOpenCard,
}: KanbanColumnProps) => {
  const { setNodeRef } = useDroppable({ id: column.id });
  const { active, over } = useDndContext();
  // In its own column the cards make room. Elsewhere a line shows the place.
  const landing =
    active && !column.cardIds.includes(active.id as string) ? over?.id : undefined;

  return (
    <section
      ref={setNodeRef}
      className="flex min-w-0 flex-col"
      data-testid={`column-${column.id}`}
    >
      <div className="sticky top-0 z-10 flex items-baseline gap-1 bg-[var(--background)] pb-3">
        <ColumnTitle
          key={column.title}
          title={column.title}
          onRename={(title) => onRename(column.id, title)}
        />
        <span title="Cards in this column" className="text-sm text-[var(--text-muted)]">
          {cards.length + tasks.length || null}
        </span>
      </div>
      <div className="relative flex flex-col gap-2">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              today={today}
              canDrag={!isSearching}
              isLanding={landing === card.id}
              onOpen={onOpenCard}
            />
          ))}
        </SortableContext>
        {landing === column.id ? (
          <div className="absolute inset-x-0 -bottom-1 h-[2px] translate-y-1/2 bg-[var(--accent)]" />
        ) : null}
      </div>
      {/* Outside the sortable list, so they are never part of the order of the cards. */}
      {tasks.length > 0 ? (
        <div className={cards.length > 0 ? "mt-4" : undefined}>
          <LinearGroup tasks={tasks} today={today} />
        </div>
      ) : null}
      {isSearching && cards.length + tasks.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No matches</p>
      ) : null}
      <NewCardForm onAdd={(fields) => onAddCard(column.id, fields)} />
    </section>
  );
};
