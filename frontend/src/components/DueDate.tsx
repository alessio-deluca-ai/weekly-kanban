import clsx from "clsx";
import { briefDay, formatDay, localDay } from "@/lib/dates";

type DueDateProps = {
  day: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
  /** Whether "Late" is only read aloud, where there is no room: the date is red. */
  isShort?: boolean;
};

export const DueDate = ({ day, today, isShort = false }: DueDateProps) => {
  const isLate = today !== null && day < today;
  const isPrefixHidden = !isLate || isShort;
  return (
    <span
      title={formatDay(day)}
      className={clsx(
        "whitespace-nowrap text-xs",
        isLate && "font-semibold text-[var(--error)]"
      )}
    >
      <span className={isPrefixHidden ? "sr-only" : undefined}>
        {isLate ? "Late: " : "Due "}
      </span>
      {briefDay(day, today ?? localDay(new Date()))}
    </span>
  );
};

/** For the grey line of a card. In the week, where the column is shown, the place already
 * says the day: only a late date is shown, first, as the end of a long line is cut. */
export const dateAndColumn = (
  day: string | null | undefined,
  today: string | null,
  columnTitle: string | undefined
) => [
  day && (today || !columnTitle) ? (
    <DueDate key="date" day={day} today={today} isShort />
  ) : null,
  columnTitle ? <span key="column">{columnTitle}</span> : null,
];
