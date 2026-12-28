import type { CalendarEvent } from "@/lib/api";

/** The user's calendar for one day: only text, so nothing to drag, edit or delete. */
export const CalendarEvents = ({ events }: { events: CalendarEvent[] }) => (
  <ul aria-label="Calendar" className="flex flex-col gap-2">
    {events.map((event, index) => (
      <li
        key={index}
        data-testid="event"
        className="break-words border-l-2 border-[var(--quiet-line)] px-2 text-xs text-[var(--text-muted)]"
      >
        <span className="font-semibold text-[var(--text)]">{event.time}</span> {event.title}
      </li>
    ))}
  </ul>
);
