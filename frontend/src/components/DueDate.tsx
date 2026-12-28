import clsx from "clsx";
import { briefDay, formatDay, localDay } from "@/lib/dates";

type DueDateProps = {
  day: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
};

export const DueDate = ({ day, today }: DueDateProps) => {
  const isLate = today !== null && day < today;
  return (
    <span
      title={formatDay(day)}
      className={clsx(
        "whitespace-nowrap text-xs",
        isLate ? "font-semibold text-[var(--error)]" : "text-[var(--text-muted)]"
      )}
    >
      {isLate ? "Late: " : <span className="sr-only">Due </span>}
      {briefDay(day, today ?? localDay(new Date()))}
    </span>
  );
};
