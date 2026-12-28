import { useEffect, useRef, useState, type ReactNode } from "react";
import { DueDate } from "@/components/DueDate";
import { EditCardForm } from "@/components/EditCardForm";
import { CloseIcon } from "@/components/icons";
import {
  dangerTextButtonClass,
  fieldClass,
  iconButtonClass,
  quietButtonClass,
  selectClass,
  strongButtonClass,
} from "@/components/styles";
import type { Card, CardFields, Column } from "@/lib/kanban";

type CardDateProps = { dueDate?: string; onDate: (dueDate: string | undefined) => void };

/** Saves a complete date at once. An emptied field changes nothing: that is what
 * "Remove date" is for. */
const CardDate = ({ dueDate, onDate }: CardDateProps) => {
  const [draft, setDraft] = useState(dueDate ?? "");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="date"
        aria-label="Date"
        value={draft}
        max="9999-12-31"
        onChange={({ target }) => {
          setDraft(target.value);
          // While a year is typed, it is 0002 or 0202 at first.
          if (target.value >= "1000") {
            onDate(target.value);
          }
        }}
        onBlur={() => setDraft(dueDate ?? "")}
        className={fieldClass}
      />
      {dueDate ? (
        <button
          type="button"
          tabIndex={0}
          onClick={() => {
            setDraft("");
            onDate(undefined);
          }}
          className={quietButtonClass}
        >
          Remove date
        </button>
      ) : null}
    </div>
  );
};

type CardDetailsProps = {
  card: Card;
  columns: Column[];
  /** The day on the browser's clock. */
  today: string;
  /** Whether the card can only be read, as while a plan is open. */
  isReadOnly: boolean;
  onEdit: (cardId: string, fields: CardFields) => void;
  /** Moves the card to the end of the user's own cards in a column. */
  onMove: (cardId: string, columnId: string) => void;
  onDelete: (cardId: string) => void;
  onClose: () => void;
  /** An error message, which would be hidden behind the panel. */
  children?: ReactNode;
};

/** All of one card, in a panel over the page. */
export const CardDetails = ({
  card,
  columns,
  today,
  isReadOnly,
  onEdit,
  onMove,
  onDelete,
  onClose,
  children,
}: CardDetailsProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const column = columns.find(({ cardIds }) => cardIds.includes(card.id))!;
  const isLate =
    column !== columns.at(-1) && card.dueDate !== undefined && card.dueDate < today;

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Card details"
      // Escape leaves the form first, so a text is not lost by accident.
      onCancel={(event) => {
        event.preventDefault();
        if (isEditing) {
          setIsEditing(false);
        } else {
          onClose();
        }
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current && !isEditing) {
          onClose();
        }
      }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-none border-l border-[var(--row-line)] bg-[var(--panel)] text-sm text-[var(--text)] backdrop:bg-black/50 sm:w-[380px]"
    >
      <div className="flex min-h-full flex-col gap-6 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 whitespace-pre-wrap break-words text-base font-semibold">
            {isEditing ? "Edit card" : card.title}
          </h2>
          <button
            type="button"
            tabIndex={0}
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className={`${iconButtonClass} -mr-2 -mt-1 hover:text-[var(--text)]`}
          >
            <CloseIcon />
          </button>
        </div>
        {isEditing ? (
          <EditCardForm
            key={`${card.title}:${card.details}:${card.dueDate}`}
            card={card}
            onSave={(fields) => {
              onEdit(card.id, fields);
              setIsEditing(false);
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <>
            {card.details ? (
              <p className="whitespace-pre-wrap break-words">{card.details}</p>
            ) : null}
            <dl className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
              <dt className={isLate ? "text-[var(--error)]" : "text-[var(--text-muted)]"}>
                {isLate ? "Late" : "Date"}
              </dt>
              <dd>
                {!isReadOnly ? (
                  <CardDate
                    dueDate={card.dueDate}
                    onDate={(dueDate) =>
                      onEdit(card.id, { title: card.title, details: card.details, dueDate })
                    }
                  />
                ) : card.dueDate ? (
                  <DueDate day={card.dueDate} today={isLate ? today : null} />
                ) : (
                  "No date"
                )}
              </dd>
              <dt className="text-[var(--text-muted)]">Column</dt>
              <dd className="min-w-0 break-words">
                {isReadOnly ? (
                  column.title
                ) : (
                  <select
                    aria-label="Column"
                    value={column.id}
                    onChange={(event) => onMove(card.id, event.target.value)}
                    className={selectClass}
                  >
                    {columns.map(({ id, title }) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </select>
                )}
              </dd>
            </dl>
            {isReadOnly ? (
              <p className="text-[var(--text-muted)]">
                Cards are locked while the plan is open.
              </p>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  tabIndex={0}
                  onClick={() => setIsEditing(true)}
                  className={strongButtonClass}
                >
                  Edit
                </button>
                <button
                  type="button"
                  tabIndex={0}
                  onClick={() => onDelete(card.id)}
                  className={dangerTextButtonClass}
                >
                  Delete
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {children}
    </dialog>
  );
};
