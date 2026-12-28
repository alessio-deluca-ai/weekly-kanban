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
        "text-xs",
        isLate ? "font-semibold text-[var(--error)]" : "text-[var(--text-muted)]"
      )}
    >
      {isLate ? "Late: " : "Due "}
      {formatDay(day)}
    </span>
  );
};
