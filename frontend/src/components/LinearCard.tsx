import clsx from "clsx";
import type { LinearTask } from "@/lib/api";
import { formatDay } from "@/lib/dates";

type LinearCardProps = {
  task: LinearTask;
  /** The day on the browser's clock, as YYYY-MM-DD. */
  today: string;
};

export const LinearCard = ({ task, today }: LinearCardProps) => {
  const isLate = task.dueDate !== null && task.dueDate < today;

  return (
    <a
      href={task.url}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      data-testid={`task-${task.identifier}`}
      className="block rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[var(--shadow-card)] transition hover:shadow-[var(--shadow-card-hover)]"
    >
      <span className="text-xs font-semibold text-[var(--text-muted)]">
        {task.identifier}
      </span>
      <h3 className="mt-0.5 break-words font-display text-[15px] font-semibold leading-snug text-[var(--text)]">
        {task.title}
      </h3>
      <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-[var(--text-muted)]">
        <span>{task.priorityLabel}</span>
        {task.dueDate ? (
          <span className={clsx(isLate && "font-semibold text-[var(--error)]")}>
            {isLate ? "Late: " : "Due "}
            {formatDay(task.dueDate)}
          </span>
        ) : null}
      </p>
    </a>
  );
};
