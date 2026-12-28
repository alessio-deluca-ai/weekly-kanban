import clsx from "clsx";
import { CardText, ringClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { LinearId, LinearLink } from "@/components/LinearLink";
import type { LinearTask } from "@/lib/api";

const SHOWN_PRIORITIES = ["Urgent", "High"];

type LinearGroupProps = {
  tasks: LinearTask[];
  /** The board column of a task, shown where the task is not in it. */
  columnTitle?: (task: LinearTask) => string;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
};

/** The Linear tasks of one column, which cannot be dragged, edited or deleted. */
export const LinearGroup = ({ tasks, columnTitle, today }: LinearGroupProps) => (
  <section
    aria-label="Linear"
    className="rounded-lg border border-dashed border-[var(--linear-line)] px-3 pb-1 pt-2"
  >
    <p className="text-xs font-semibold text-[var(--text-soft)]">Linear</p>
    {tasks.map((task) => (
      <article
        key={task.identifier}
        data-testid={`task-${task.identifier}`}
        className={clsx(
          ringClass,
          "border-[var(--row-line)] py-2 not-last:border-b"
        )}
      >
        <CardText
          title={<LinearLink task={task} isCut />}
          parts={[
            <LinearId key="id" task={task} />,
            columnTitle?.(task),
            !columnTitle && SHOWN_PRIORITIES.includes(task.priorityLabel) ? (
              <span className="text-[var(--text)]">{task.priorityLabel}</span>
            ) : null,
            task.dueDate ? <DueDate day={task.dueDate} today={today} isShort /> : null,
          ]}
        />
      </article>
    ))}
  </section>
);
