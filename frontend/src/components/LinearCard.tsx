import clsx from "clsx";
import { CardText, cardClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { OpenIcon } from "@/components/icons";
import type { LinearTask } from "@/lib/api";
import { useFullText } from "@/lib/useFullText";

type LinearCardProps = {
  task: LinearTask;
  /** The board column, shown where the task is not in it. */
  columnTitle?: string;
  /** Whether to show the date, which is not needed on the day itself. */
  hasDate?: boolean;
  /** The day on the browser's clock, or null where nothing is shown as late. */
  today: string | null;
};

const HINT = "Opens in Linear. It can't be moved here.";
const SHOWN_PRIORITIES = ["Urgent", "High"];

/** A Linear task. Its label is a link, and it cannot be dragged, edited or deleted. */
export const LinearCard = ({
  task,
  columnTitle,
  hasDate = true,
  today,
}: LinearCardProps) => {
  const { isFull, onClick } = useFullText();
  const { identifier, title, priorityLabel, dueDate } = task;
  return (
    <article
      onClick={onClick}
      title={`${title}\n\nPriority: ${priorityLabel}\n${HINT}`}
      data-testid={`task-${identifier}`}
      className={clsx(
        cardClass(columnTitle !== undefined),
        "border-dashed border-[var(--linear-line)] transition hover:border-[var(--text)]"
      )}
    >
      <CardText
        title={title}
        columnTitle={columnTitle}
        label={
          <a
            href={task.url}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            // Safari skips links on Tab without it.
            tabIndex={0}
            title={HINT}
            className="flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--quiet-line)] px-2 text-[var(--text)] transition hover:border-[var(--text)] touch:py-1"
          >
            <span>
              <span className="sr-only">Linear </span>
              {identifier}
            </span>
            <OpenIcon />
          </a>
        }
        priority={SHOWN_PRIORITIES.includes(priorityLabel) ? priorityLabel : undefined}
        dueDate={dueDate && hasDate ? <DueDate day={dueDate} today={today} /> : null}
        isFull={isFull}
      />
    </article>
  );
};
