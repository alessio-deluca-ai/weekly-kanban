import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { LinearTask } from "@/lib/api";
import type { Card, CardFields, Column } from "@/lib/kanban";
import { ColumnTitle } from "@/components/ColumnTitle";
import { KanbanCard } from "@/components/KanbanCard";
import { LinearCard } from "@/components/LinearCard";
import { NewCardForm } from "@/components/NewCardForm";

type KanbanColumnProps = {
  column: Column;
  /** The cards to show, which are fewer than the column has during a search. */
  cards: Card[];
  tasks: LinearTask[];
  today: string | null;
  isSearching: boolean;
  onRename: (columnId: string, title: string) => void;
  onAddCard: (columnId: string, fields: CardFields) => void;
  onEditCard: (cardId: string, fields: CardFields) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
};

export const KanbanColumn = ({
  column,
  cards,
  tasks,
  today,
  isSearching,
  onRename,
  onAddCard,
  onEditCard,
  onDeleteCard,
}: KanbanColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        "flex min-w-0 flex-col rounded-2xl bg-[var(--panel)] p-3 transition",
        isOver && "ring-2 ring-[var(--accent)]"
      )}
      data-testid={`column-${column.id}`}
    >
      <div className="flex items-center gap-2 border-b-2 border-[var(--line)] pb-2">
        <ColumnTitle
          key={column.title}
          title={column.title}
          onRename={(title) => onRename(column.id, title)}
        />
        <span
          title="Cards in this column"
          className="rounded-full bg-[var(--card)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]"
        >
          {cards.length + tasks.length}
        </span>
      </div>
      <div className="-mx-1 mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            // Keyed by its text too, so an edit form closes if the AI changes the card.
            <KanbanCard
              key={`${card.id}:${card.title}:${card.details}:${card.dueDate}`}
              card={card}
              today={today}
              canDrag={!isSearching}
              onEdit={onEditCard}
              onDelete={(cardId) => onDeleteCard(column.id, cardId)}
            />
          ))}
        </SortableContext>
        {/* Outside the sortable list, so they are never part of the order of the cards. */}
        {tasks.map((task) => (
          <LinearCard key={task.identifier} task={task} today={today} />
        ))}
        {cards.length + tasks.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--background)] px-3 py-6 text-center text-sm text-[var(--text-muted)]">
            {isSearching ? "No matches" : "Drop a card here"}
          </div>
        )}
      </div>
      <NewCardForm
        onAdd={(fields) => onAddCard(column.id, fields)}
      />
    </section>
  );
};
