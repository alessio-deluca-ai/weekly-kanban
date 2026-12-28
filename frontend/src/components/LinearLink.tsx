import type { MouseEvent } from "react";
import clsx from "clsx";
import { coverClass } from "@/components/CardText";
import type { LinearTask } from "@/lib/api";

type LinearLinkProps = {
  task: LinearTask;
  /** Whether a long title is cut, except with the keyboard focus. */
  isCut?: boolean;
};

/** With Command, Control or the middle button, the browser would open an empty tab. */
const openAppHere = (event: MouseEvent<HTMLAnchorElement>) => {
  if (event.button <= 1) {
    event.preventDefault();
    window.location.assign(event.currentTarget.href);
  }
};

/** Links to the Linear app start with this, if the server is set to open it. */
const appLink = { onClick: openAppHere, onAuxClick: openAppHere };
const newTab = { target: "_blank", rel: "noopener noreferrer" };

/** The title of a Linear task. A click anywhere on the task opens it in Linear. */
export const LinearLink = ({ task, isCut = false }: LinearLinkProps) => (
  <a
    href={task.url}
    {...(task.url.startsWith("linear://") ? appLink : newTab)}
    draggable={false}
    // Safari skips links on Tab without it.
    tabIndex={0}
    title={`${task.title}\n\nPriority: ${task.priorityLabel}\nOpens in Linear. It can't be moved here.`}
    className={clsx(coverClass, "group hover:underline")}
  >
    <span
      className={clsx("break-words", isCut && "line-clamp-2 group-focus-visible:line-clamp-none")}
    >
      {task.title}
    </span>
  </a>
);

/** Such as DEMO-5, read aloud as "Linear DEMO-5". */
export const LinearId = ({ task }: { task: LinearTask }) => (
  <>
    <span className="sr-only">Linear </span>
    {task.identifier}
  </>
);
