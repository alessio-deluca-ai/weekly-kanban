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
