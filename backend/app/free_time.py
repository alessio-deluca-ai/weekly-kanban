"""The user's busy hours and free time as text for the AI. It never holds a title."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.google_calendar import Event, free_time_hours, midnight

type Span = tuple[datetime, datetime]


def busy_spans(events: list[Event], start: datetime, end: datetime) -> list[Span]:
    """The busy time from start to end, with overlapping events as one."""
    spans: list[Span] = []
    clipped = [(max(e.start, start), min(e.end, end)) for e in events if e.is_busy]
    for first, last in sorted(span for span in clipped if span[0] < span[1]):
        if spans and first <= spans[-1][1]:
            spans[-1] = spans[-1][0], max(last, spans[-1][1])
        else:
            spans.append((first, last))
    return spans


def free_spans(events: list[Event], start: datetime, end: datetime) -> list[Span]:
    spans = []
    for first, last in busy_spans(events, start, end):
        if start < first:
            spans.append((start, first))
        start = last
    return [*spans, (start, end)] if start < end else spans


def free_on(
    day: date, events: list[Event], today: date, now: datetime, zone: ZoneInfo
) -> list[Span]:
    """The free time of a day inside FREE_TIME_HOURS. Today counts from now."""
    opens, closes = free_time_hours()
    start = datetime.combine(day, opens, zone).astimezone(UTC)
    end = datetime.combine(day, closes, zone).astimezone(UTC)
    if day == today:
        start = max(start, now.replace(second=0, microsecond=0))
    return free_spans(events, start, end)


def minutes(spans: list[Span]) -> int:
    return sum((last - first for first, last in spans), timedelta()) // timedelta(
        minutes=1
    )


def day_name(day: date) -> str:
    return f"{day:%a} {day.day} {day:%b}"


def describe_calendar(
    events: list[Event], today: date, now: datetime, zone: ZoneInfo
) -> str:
    """Busy hours and free time for this week and next week, with all sums done."""
    opens, closes = free_time_hours()
    monday = today - timedelta(days=today.weekday())

    def clock(moment: datetime, day_end: datetime) -> str:
        return "24:00" if moment == day_end else f"{moment.astimezone(zone):%H:%M}"

    def describe_week(name: str, first: date) -> list[str]:
        busy_lines, free_lines, totals = [], [], []
        for day in (first + timedelta(days=count) for count in range(7)):
            start, end = midnight(day, zone), midnight(day + timedelta(days=1), zone)
            for span in busy_spans(events, start, end):
                hours = " to ".join(clock(moment, end) for moment in span)
                text = "all day" if span == (start, end) else hours
                busy_lines.append(f"- {day_name(day)}, {text}")
            if day < today:
                continue
            spans = free_on(day, events, today, now, zone)
            total = f"{minutes(spans) // 60} h {minutes(spans) % 60:02} min"
            hours = ", ".join(
                " to ".join(clock(moment, end) for moment in span) for span in spans
            )
            mark = " (today, from now)" if day == today else ""
            free_lines.append(f"- {day_name(day)}{mark}: {total}" + (f" ({hours})" if hours else ""))
            totals.append((-minutes(spans), day, f"{day_name(day)} {total}"))
        return [
            f"Busy, {name}:",
            *(busy_lines or ["- never"]),
            f"Free, {name}, from today:",
            *free_lines,
            f"Days of {name} from most to least free: "
            + ", ".join(text for _, _, text in sorted(totals)),
        ]

    lines = describe_week("this week", monday)
    lines += describe_week("next week", monday + timedelta(days=7))
    return f"Free time counts from {opens:%H:%M} to {closes:%H:%M}.\n" + "\n".join(lines)
