/** The edge of a place under a dragged card: red if the card cannot go there. */
export const dropRingClass = (isOver: boolean, blocked: string | null) =>
  isOver && `rounded-lg ring-2 ${blocked ? "ring-[var(--error)]" : "ring-[var(--accent)]"}`;

/** Why a card cannot be dropped here. Over the place, so nothing moves during a drag. */
export const BlockedNote = ({ text }: { text: string }) => (
  <p className="absolute right-0 top-0 z-10 rounded-lg bg-[var(--panel)] p-2 text-xs font-semibold text-[var(--error)]">
    {text}
  </p>
);
