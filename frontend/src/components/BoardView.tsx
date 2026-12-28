import { useState } from "react";
import clsx from "clsx";
import { DndContext, DragOverlay, type DragEndEvent } from "@dnd-kit/core";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { KanbanColumn } from "@/components/KanbanColumn";
import type { LinearTask } from "@/lib/api";
import { findDropTarget } from "@/lib/dropTarget";
import type { BoardData, CardFields } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
import { dropAnimation } from "@/lib/reducedMotion";
import { dropTarget, useDragSensors } from "@/lib/useDragSensors";

type BoardViewProps = {
  board: BoardData;
  /** The Linear tasks, none if they are switched off. */
  tasks: LinearTask[];
  isFound: (item: { title: string }) => boolean;
  isSearching: boolean;
  today: string;
  /** The board is read-only while the AI works. */
  isLocked: boolean;
  /** Puts a card in the place of another one, or at the end of a column. */
  onMoveCard: (cardId: string, overId: string) => void;
  onRenameColumn: (columnId: string, title: string) => void;
  onAddCard: (columnId: string, fields: CardFields) => void;
  onOpenCard: (cardId: string) => void;
};

export const BoardView = ({
  board,
  tasks,
  isFound,
  isSearching,
  today,
  isLocked,
  onMoveCard,
  onRenameColumn,
  onAddCard,
  onOpenCard,
}: BoardViewProps) => {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const sensors = useDragSensors();

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveCardId(null);
    const cardId = event.active.id as string;
    const target = dropTarget(event);
    if (target && target !== cardId) {
      onMoveCard(cardId, target);
    }
  };

  const tasksIn = (columnId: string) =>
    tasks.filter((task) => matchColumn(board.columns, task.state).id === columnId);
  // Cards in the last column are finished, so they are never late.
  const todayIn = (columnId?: string) =>
    columnId === board.columns.at(-1)?.id ? null : today;

  const activeCard = activeCardId ? board.cards[activeCardId] : null;
  const activeColumn = board.columns.find(
    ({ cardIds }) => activeCardId && cardIds.includes(activeCardId)
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findDropTarget(board.columns)}
      onDragStart={({ active }) => setActiveCardId(active.id as string)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCardId(null)}
    >
      <section
        aria-label="Board"
        inert={isLocked}
        className={clsx(
          // Columns stack on a phone. Otherwise they share the full width, and scroll
          // sideways once they reach their minimum width.
          "no-scrollbar grid flex-1 gap-6 px-4 pb-6 pt-2 transition-opacity sm:px-8",
          "sm:min-h-0 sm:auto-cols-[minmax(168px,1fr)] sm:grid-flow-col sm:grid-rows-[1fr] sm:overflow-auto",
          isLocked && "opacity-75"
        )}
      >
        {board.columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            cards={column.cardIds.map((cardId) => board.cards[cardId]).filter(isFound)}
            tasks={tasksIn(column.id).filter(isFound)}
            today={todayIn(column.id)}
            isSearching={isSearching}
            onRename={onRenameColumn}
            onAddCard={onAddCard}
            onOpenCard={onOpenCard}
          />
        ))}
      </section>
      <DragOverlay dropAnimation={dropAnimation()}>
        {activeCard ? (
          <KanbanCardPreview card={activeCard} today={todayIn(activeColumn?.id)} />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
