import clsx from "clsx";
import type { ReactNode } from "react";

/** The box of a card. Only its edge depends on whose card it is. */
export const cardClass = (isSlim: boolean) =>
  clsx("relative rounded-lg border bg-[var(--card)]", isSlim ? "p-2" : "p-3");

type CardTextProps = {
  title: string;
  /** Where the card comes from, if it is not the user's own. */
  label?: string;
  details?: string;
  /** The board column, shown where the card is not in it. */
  columnTitle?: string;
  /** The last line, such as the due date. */
  footer?: ReactNode;
  /** Whether the last line leaves room for the two buttons in the corner. */
  hasButtons?: boolean;
};

/** The text of the user's own cards and of Linear tasks, so they look the same. */
export const CardText = ({
  title,
  label,
  details,
  columnTitle,
  footer,
  hasButtons = false,
}: CardTextProps) => {
  const lines = [
    { text: label, className: "text-xs font-semibold" },
    { text: details, className: columnTitle ? "text-xs" : "text-sm" },
    { text: columnTitle && `Column: ${columnTitle}`, className: "text-xs" },
    { text: footer, className: "text-xs" },
  ].filter(({ text }) => text);

  return (
    <>
      <h4 className="break-words font-display text-sm font-semibold text-[var(--text)]">
        {title}
      </h4>
      {lines.map(({ text, className }, index) => (
        <p
          key={index}
          className={clsx("mt-1 break-words text-[var(--text-muted)]", className)}
        >
          {text}
          {hasButtons && index === lines.length - 1 ? (
            // It moves to a line of its own if the text leaves no room.
            <span className="inline-block w-[72px] sm:w-[56px]">&nbsp;</span>
          ) : null}
        </p>
      ))}
    </>
  );
};
