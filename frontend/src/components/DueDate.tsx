import clsx from "clsx";
import { formatDay } from "@/lib/dates";

type DueDateProps = {
  day: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
};

export const DueDate = ({ day, today }: DueDateProps) => {
  const isLate = today !== null && day < today;
  return (
    <span
      className={clsx(
        "inline-block text-xs",
        isLate ? "font-semibold text-[var(--error)]" : "text-[var(--text-muted)]"
      )}
    >
      {isLate ? "Late: " : "Due "}
      {/* If the column is too narrow, the line breaks before the date, never in it. */}
      <span className="whitespace-nowrap">{formatDay(day)}</span>
    </span>
  );
};
