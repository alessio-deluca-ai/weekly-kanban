import clsx from "clsx";
import type { ReactNode } from "react";

/** The box of a card. Only its edge depends on whose card it is. */
export const cardClass = (isSlim: boolean) =>
  clsx("group relative rounded-lg border bg-[var(--card)]", isSlim ? "p-2" : "p-3");

const FULL_ON_FOCUS =
  "group-focus-visible:line-clamp-none group-has-[:focus-visible]:line-clamp-none";

type CardTextProps = {
  title: string;
  details?: string;
  /** The board column, shown where the card is not in it. */
  columnTitle?: string;
  /** The link of a Linear task. */
  label?: ReactNode;
  /** Only what is urgent. */
  priority?: string;
  dueDate?: ReactNode;
  isFull?: boolean;
  /** Whether there are buttons in the corner, which must not cover the full text. */
  hasButtons?: boolean;
};

/** The text of the user's own cards and of Linear tasks, so they look the same. */
export const CardText = ({
  title,
  details,
  columnTitle,
  label,
  priority,
  dueDate,
  isFull = false,
  hasButtons = false,
}: CardTextProps) => {
  const isEmpty = !(label || priority || columnTitle || dueDate);
  return (
    <>
      <h4
        className={clsx(
          "break-words text-sm font-semibold text-[var(--text)]",
          !isFull && [columnTitle ? "line-clamp-3" : "line-clamp-2", FULL_ON_FOCUS]
        )}
      >
        {title}
      </h4>
      {details ? (
        <p
          className={clsx(
            "mt-1 break-words text-xs text-[var(--text-muted)]",
            !isFull && ["line-clamp-2", FULL_ON_FOCUS]
          )}
        >
          {details}
        </p>
      ) : null}
      {isEmpty && !hasButtons ? null : (
        <div
          className={clsx(
            "mt-2 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]",
            isEmpty && !isFull
              ? "hidden group-focus-visible:flex group-has-[:focus-visible]:flex touch:flex"
              : "flex"
          )}
        >
          {label}
          {priority ? <span className="text-[var(--text)]">{priority}</span> : null}
          {columnTitle ? <span className="min-w-0 break-words">{columnTitle}</span> : null}
          {dueDate}
          {hasButtons ? (
            // Room for the buttons where they show together with the full text.
            <span
              className={clsx(
                "ml-auto h-4 w-[72px]",
                !isFull &&
                  "hidden group-focus-visible:block group-has-[:focus-visible]:block touch:block"
              )}
            />
          ) : null}
        </div>
      )}
    </>
  );
};
