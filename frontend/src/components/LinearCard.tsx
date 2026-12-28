import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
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
    className={clsx(
      cardClass(columnTitle !== undefined),
      "block border-dashed border-[var(--text-muted)] shadow-[var(--shadow-card)] transition hover:shadow-[var(--shadow-card-hover)]"
    )}
  >
    <CardText
      title={task.title}
      label={`Linear ${task.identifier}`}
      columnTitle={columnTitle}
      footer={
        <>
          <span className="mr-3">{task.priorityLabel}</span>
          {task.dueDate ? <DueDate day={task.dueDate} today={today} /> : null}
        </>
      }
    />
  </a>
);
