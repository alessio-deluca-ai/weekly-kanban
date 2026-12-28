import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { KanbanCard } from "@/components/KanbanCard";
import { LinearGroup } from "@/components/LinearGroup";
import { BlockedNote, dropRingClass } from "@/components/WeekRow";
import type { LinearTask } from "@/lib/api";
import type { Card, Column } from "@/lib/kanban";
import { NO_DATE } from "@/lib/week";

// The cards keep the order of the board, so they never make room for another.
const stayInPlace = () => null;

type NoDateColumnProps = {
  cards: { card: Card; column: Column }[];
  tasks: { task: LinearTask; column: Column }[];
  /** Why the card being dragged cannot be dropped here, or null if it can. */
  blocked: string | null;
  isSearching: boolean;
  isLocked: boolean;
  onOpenCard: (cardId: string) => void;
};

/** What has no day yet, next to the week or below it. */
export const NoDateColumn = ({
  cards,
  tasks,
  blocked,
  isSearching,
  isLocked,
  onOpenCard,
}: NoDateColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: NO_DATE });
  const count = cards.length + tasks.length;
  return (
    <section
      ref={setNodeRef}
      aria-label="No date"
      inert={isLocked}
      data-testid={`week-${NO_DATE}`}
      className={clsx("relative flex min-w-0 flex-col", dropRingClass(isOver, blocked))}
    >
      <div className="flex items-baseline gap-2 pb-3 text-sm">
        <h3 className="font-semibold text-[var(--text)]">No date</h3>
        <span title="Cards without a date" className="text-[var(--text-muted)]">
          {count || null}
        </span>
      </div>
      {blocked ? <BlockedNote text={blocked} /> : null}
      {cards.length > 0 ? (
        <div className={clsx("flex flex-col gap-2", tasks.length > 0 && "mb-4")}>
          <SortableContext items={cards.map(({ card }) => card.id)} strategy={stayInPlace}>
            {cards.map(({ card, column }) => (
              <KanbanCard
                key={card.id}
                card={card}
                columnTitle={column.title}
                today={null}
                canDrag={!isSearching}
                onOpen={onOpenCard}
              />
            ))}
          </SortableContext>
        </div>
      ) : null}
      {tasks.length > 0 ? (
        <LinearGroup
          tasks={tasks.map(({ task }) => task)}
          columnTitle={(task) => tasks.find((item) => item.task === task)!.column.title}
          today={null}
        />
      ) : null}
      {count === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          {isSearching ? "No matches" : "No cards"}
        </p>
      ) : null}
    </section>
  );
};
