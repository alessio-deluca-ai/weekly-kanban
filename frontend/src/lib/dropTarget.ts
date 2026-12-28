import {
  closestCorners,
  pointerWithin,
  type CollisionDetection,
} from "@dnd-kit/core";
import type { Column } from "@/lib/kanban";

/**
 * Pick the drop target from the pointer, not from the corners of the dragged card:
 * those depend on the column's height and on where the card is held.
 */
export const findDropTarget =
  (columns: Column[]): CollisionDetection =>
  (args) => {
    const underPointer = pointerWithin(args).map(({ id }) => id);
    const column = columns.find(({ id }) => underPointer.includes(id));
    if (!column || !args.pointerCoordinates) {
      return closestCorners(args);
    }

    const { y } = args.pointerCoordinates;
    const rectOf = (cardId: string) => args.droppableRects.get(cardId)!;
    const { cardIds } = column;
    const from = cardIds.indexOf(args.active.id as string);

    // Moving down its own column, a card takes the place of the last card it passed.
    const lastPassed = cardIds.findLastIndex((id) => rectOf(id).top < y);
    if (from !== -1 && lastPassed >= from) {
      return [{ id: cardIds[lastPassed] }];
    }

    // Otherwise it goes before the first card below the pointer, or to the end.
    const next = cardIds.find((id) => {
      const { top, height, bottom } = rectOf(id);
      return y < (from === -1 ? top + height / 2 : bottom);
    });
    return [{ id: next ?? column.id }];
  };
