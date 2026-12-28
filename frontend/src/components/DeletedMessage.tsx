import { outlineButtonClass } from "@/components/styles";

/** Gets the focus after a card is deleted, as the card is gone. */
export const UNDO_DELETE_ID = "undo-delete";

/** Says that a card was deleted, with a way back. */
export const DeletedMessage = ({ onUndo }: { onUndo: () => void }) => (
  <div
    role="status"
    className="flex items-center justify-between gap-4 rounded-lg border border-[var(--quiet-line)] bg-[var(--card)] py-2 pl-4 pr-2 text-sm shadow-[var(--shadow)]"
  >
    Card deleted
    <button
      type="button"
      id={UNDO_DELETE_ID}
      tabIndex={0}
      onClick={onUndo}
      className={outlineButtonClass}
    >
      Undo
    </button>
  </div>
);
