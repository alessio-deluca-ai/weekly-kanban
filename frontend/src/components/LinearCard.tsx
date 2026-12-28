import { DueDate } from "@/components/DueDate";
import type { LinearTask } from "@/lib/api";

type LinearCardProps = {
  task: LinearTask;
  /** The board column, shown where the task is not in it. */
  columnTitle?: string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
};

/** A Linear task: only a link, so it cannot be dragged, edited or deleted. */
export const LinearCard = ({ task, columnTitle, today }: LinearCardProps) => (
  <a
    href={task.url}
    target="_blank"
    rel="noopener noreferrer"
    draggable={false}
    title="Open in Linear"
    data-testid={`task-${task.identifier}`}
    className="block rounded-xl border border-dashed border-[var(--text-muted)] bg-[var(--panel)] p-3 transition hover:bg-[var(--card)]"
  >
    <span className="text-xs font-semibold text-[var(--text-muted)]">
      Linear {task.identifier}
    </span>
    <h4 className="mt-0.5 break-words font-display text-[15px] font-semibold leading-snug text-[var(--text)]">
      {task.title}
    </h4>
    {columnTitle ? (
      <p className="mt-1 text-xs text-[var(--text-muted)]">Column: {columnTitle}</p>
    ) : null}
    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-[var(--text-muted)]">
      <span>{task.priorityLabel}</span>
      {task.dueDate ? <DueDate day={task.dueDate} today={today} /> : null}
    </p>
  </a>
);
