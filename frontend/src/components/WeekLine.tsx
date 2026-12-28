import { useDraggable } from "@dnd-kit/core";
import clsx from "clsx";
import type { ReactNode } from "react";
import { previewClass, ringClass } from "@/components/CardText";
import { DueDate } from "@/components/DueDate";
import { LinearId, LinearLink } from "@/components/LinearLink";
import { OpenCardButton } from "@/components/OpenCardButton";
import type { CalendarEvent, LinearTask } from "@/lib/api";
import type { Card } from "@/lib/kanban";

type LineProps = {
  /** The time of an event, or the date of what is late. */
  time?: ReactNode;
  title: ReactNode;
  /** The details of the user's own card, shown in the space that the title leaves. */
  details?: string;
  linearId?: ReactNode;
  columnTitle?: string;
};

/** One line of the week. On a narrow screen the ID and the column are below the title. */
const Line = ({ time, title, details, linearId, columnTitle }: LineProps) => (
  <div className="grid grid-cols-[52px_minmax(0,1fr)] items-baseline gap-x-4 py-1 text-sm lg:grid-cols-[52px_minmax(0,1fr)_90px_110px]">
    <span>{time}</span>{" "}
    <div className="flex min-w-0 items-baseline">
      <span className="min-w-0 break-words">{title}</span>
      {details?.trim() ? (
        // No width of its own, not even for the gap, so the title never makes room for it.
        <span data-testid="preview" className={`min-w-0 flex-1 indent-2 ${previewClass}`}>
          {details}
        </span>
      ) : null}
    </div>
    <div className="col-start-2 flex min-w-0 items-baseline gap-2 text-xs lg:contents">
      {linearId ? (
        <span className="mt-1 max-w-full truncate rounded-lg border border-dashed border-[var(--linear-line)] px-2 text-[var(--text)] lg:col-start-3 lg:mt-0 lg:justify-self-start">
          {linearId}
        </span>
      ) : null}
      {columnTitle ? (
        <span className="min-w-0 break-words text-[var(--text-muted)] lg:col-start-4">
          {columnTitle}
        </span>
      ) : null}
    </div>
  </div>
);

/** The user's calendar: only text, so nothing to drag, edit or delete. */
export const EventLine = ({ event }: { event: CalendarEvent }) => (
  <li data-testid="event" className="text-[var(--text-muted)]">
    <Line time={event.time} title={event.title} />
  </li>
);

type TaskLineProps = {
  columnTitle: string;
  /** Today on the browser's clock where the date is shown, as in Late. */
  lateToday: string | null;
};

const lateDate = (day: string | null | undefined, today: string | null) =>
  day && today ? <DueDate day={day} today={today} isShort /> : null;

type CardLineProps = TaskLineProps & {
  card: Card;
  canDrag: boolean;
  onOpen: (cardId: string) => void;
};

export const CardLine = ({ card, columnTitle, lateToday, canDrag, onOpen }: CardLineProps) => {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: card.id,
    disabled: !canDrag,
  });
  return (
    <article
      ref={setNodeRef}
      className={clsx(
        ringClass,
        "rounded-lg hover:bg-[var(--card)]",
        isDragging && "opacity-50"
      )}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <Line
        time={lateDate(card.dueDate, lateToday)}
        title={<OpenCardButton card={card} onOpen={onOpen} />}
        details={card.details}
        columnTitle={columnTitle}
      />
    </article>
  );
};

type LinearLineProps = TaskLineProps & { task: LinearTask };

export const LinearLine = ({ task, columnTitle, lateToday }: LinearLineProps) => (
  <article data-testid={`task-${task.identifier}`} className={clsx(ringClass, "rounded-lg")}>
    <Line
      time={lateDate(task.dueDate, lateToday)}
      title={<LinearLink task={task} />}
      linearId={<LinearId task={task} />}
      columnTitle={columnTitle}
    />
  </article>
);

/** The copy of a line that follows the mouse. */
export const CardLinePreview = ({ card, columnTitle }: { card: Card; columnTitle: string }) => (
  <article className="rounded-lg bg-[var(--card-hover)] shadow-[var(--shadow)]">
    <Line title={card.title} details={card.details} columnTitle={columnTitle} />
  </article>
);
