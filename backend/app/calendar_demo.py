"""An invented calendar for demo mode, in the shape Google sends it."""

from datetime import date, timedelta

# Without a time zone these are on the clock of whoever looks at them.
CALENDAR = """\
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Invented//Demo//EN
{events}
END:VCALENDAR
"""


def event(uid: str, title: str, start: str, end: str, *more: str) -> str:
    lines = [f"UID:{uid}", "DTSTAMP:20260101T000000Z", f"SUMMARY:{title}"]
    lines += [f"DTSTART{start}", f"DTEND{end}", *more]
    return "\n".join(["BEGIN:VEVENT", *lines, "END:VEVENT"])


def demo_calendar(today: date) -> bytes:
    """Events around this week, among them a moved, a cancelled and a free one."""
    monday = today - timedelta(days=today.weekday())

    def at(day: int, clock: str) -> str:
        return f":{monday + timedelta(days=day):%Y%m%d}T{clock}00"

    def all_day(day: int) -> str:
        return f";VALUE=DATE:{monday + timedelta(days=day):%Y%m%d}"

    weekly = "RRULE:FREQ=WEEKLY"
    events = [
        event("open", "Open the bakery", at(-28, "0900"), at(-28, "1000"), weekly),
        event("team", "Team meeting", at(-27, "1430"), at(-27, "1515"), weekly),
        # This week the team meets on Wednesday, and next week not at all.
        event(
            "team", "Team meeting", at(2, "1100"), at(2, "1200"),
            f"RECURRENCE-ID{at(1, '1430')}",
        ),
        event(
            "team", "Team meeting", at(8, "1430"), at(8, "1515"),
            f"RECURRENCE-ID{at(8, '1430')}", "STATUS:CANCELLED",
        ),
        event("tax", "Meet the accountant", at(1, "1000"), at(1, "1300")),
        event("music", "Lunch concert", at(2, "1230"), at(2, "1330"), "TRANSP:TRANSPARENT"),
        event("fair", "Bread fair", all_day(3), all_day(5)),
        event("night", "Night baking", at(5, "2200"), at(6, "0130")),
        event("course", "Baking course", at(9, "0930"), at(9, "1630")),
    ]
    return CALENDAR.format(events="\n".join(events)).replace("\n", "\r\n").encode()
