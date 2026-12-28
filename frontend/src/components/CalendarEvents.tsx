import type { CalendarEvent } from "@/lib/api";

/** The user's calendar for one day: only text, so nothing to drag, edit or delete. */
export const CalendarEvents = ({ events }: { events: CalendarEvent[] }) => (
  <ul aria-label="Calendar" className="flex flex-col gap-1">
    {events.map((event, index) => (
      <li
        key={index}
        data-testid="event"
        className="break-words rounded-lg bg-[var(--hover)] px-2 py-1 text-xs leading-4 text-[var(--text-muted)]"
      >
        <span className="font-semibold">{event.time}</span> {event.title}
      </li>
    ))}
  </ul>
);
