import clsx from "clsx";
import { CardText, ringClass } from "@/components/CardText";
import { dateAndColumn } from "@/components/DueDate";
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
    {tasks.map((task) => {
      const [date, column] = dateAndColumn(task.dueDate, today, columnTitle?.(task));
      const id = <LinearId key="id" task={task} />;
      const priority = SHOWN_PRIORITIES.includes(task.priorityLabel) ? (
        <span key="priority" className="text-[var(--text)]">
          {task.priorityLabel}
        </span>
      ) : null;
      return (
        <article
          key={task.identifier}
          data-testid={`task-${task.identifier}`}
          className={clsx(ringClass, "border-[var(--row-line)] py-2 not-last:border-b")}
        >
          <CardText
            title={<LinearLink task={task} isCut />}
            parts={
              // In a slim column the end is cut, so what matters most is first.
              column
                ? date
                  ? [date, column, id]
                  : [id, column, priority]
                : [id, priority, date]
            }
          />
        </article>
      );
    })}
  </section>
);
