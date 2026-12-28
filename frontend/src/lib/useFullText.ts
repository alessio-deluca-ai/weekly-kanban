import { useState, type MouseEvent } from "react";

/** Whether a card shows its full text, which a tap or a click on it switches.
 *
 * With the keyboard it shows while the card has the focus, see CardText. */
export const useFullText = () => {
  const [isFull, setIsFull] = useState(false);
  const onClick = ({ target }: MouseEvent) => {
    if (!(target as Element).closest("a, button")) {
      setIsFull(!isFull);
    }
  };
  return { isFull, onClick };
};
