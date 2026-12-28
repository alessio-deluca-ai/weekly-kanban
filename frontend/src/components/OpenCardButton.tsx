import clsx from "clsx";
import { coverClass } from "@/components/CardText";
import type { Card } from "@/lib/kanban";

/** The id of the button that opens a card, which gets the focus back afterwards. */
export const openButtonId = (cardId: string) => `open-${cardId}`;

type OpenCardButtonProps = {
  card: Card;
  /** Whether a long title is cut. */
  isCut?: boolean;
  onOpen: (cardId: string) => void;
};

/** The title of a card. A click anywhere on the card opens its details. */
export const OpenCardButton = ({ card, isCut = false, onOpen }: OpenCardButtonProps) => (
  <button
    type="button"
    id={openButtonId(card.id)}
    // Safari skips buttons and links on Tab, unless they have a tabIndex.
    tabIndex={0}
    aria-haspopup="dialog"
    title={`${card.title}\n\n${card.details}`.trim()}
    onClick={() => onOpen(card.id)}
    className={coverClass}
  >
    <span className={clsx("break-words", isCut && "line-clamp-2")}>{card.title}</span>
  </button>
);
