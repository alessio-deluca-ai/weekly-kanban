"""Reads the user's Google Calendar. Nothing here is ever saved or logged."""

import logging
import os
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import httpx2
import recurring_ical_events
from fastapi import APIRouter, Response
from icalendar import Calendar
from pydantic import BaseModel

from app.auth import CurrentUser
from app.calendar_demo import demo_calendar
from app.linear import is_demo

router = APIRouter(prefix="/api")

HOST = "calendar.google.com"
TIMEOUT_SECONDS = 15

NOT_SET = "GOOGLE_CALENDAR_ICS_URL is not set. Add it to .env and start the app again."
WRONG_ADDRESS = (
    "The address is wrong. Check GOOGLE_CALENDAR_ICS_URL in .env: it must be the "
    f"secret iCal address, starting with https://{HOST}/."
)
NO_ANSWER = "Google Calendar is not answering. Please try again later."
UNREADABLE = "Google Calendar sent an answer this app cannot read."

DEFAULT_HOURS = "09:00-18:00"
WRONG_HOURS = (
    f"FREE_TIME_HOURS in .env is written wrong. Write it like {DEFAULT_HOURS} and start "
    "the app again."
)
CLOCK = r"((?:[01]\d|2[0-3]):[0-5]\d)"

# The HTTP library can log addresses, and this one is a secret.
for name in ("httpx2", "httpcore2"):
    logging.getLogger(name).setLevel(logging.WARNING)


class CalendarError(Exception):
    """A calendar could not be read. The message is safe to show to the user."""


@dataclass(frozen=True)
class Event:
    title: str
    # In UTC, so that sums and comparisons are right when the clocks change.
    start: datetime
    end: datetime
    is_busy: bool


class ShownEvent(BaseModel):
    day: date
    # Such as "14:30", "All day", or "Until 01:30" if it began on an earlier day.
    time: str
    title: str


class CalendarStatus(BaseModel):
    isSetUp: bool


class CalendarWeek(BaseModel):
    demo: bool
    events: list[ShownEvent]
    # What is wrong, if anything. The calendars that can be read are still shown.
    problems: list[str]


def addresses() -> list[str]:
    setting = os.environ.get("GOOGLE_CALENDAR_ICS_URL", "")
    return [address.strip() for address in setting.split(",") if address.strip()]


def free_time_hours() -> tuple[time, time]:
    """The part of the day in which free time counts."""
    setting = os.environ.get("FREE_TIME_HOURS", "").strip() or DEFAULT_HOURS
    match = re.fullmatch(rf"{CLOCK}\s*-\s*{CLOCK}", setting, re.ASCII)
    if match is None or match[1] >= match[2]:
        raise CalendarError(WRONG_HOURS)
    return time.fromisoformat(match[1]), time.fromisoformat(match[2])


def is_allowed(address: str) -> bool:
    if not address.isascii() or not address.isprintable() or " " in address:
        return False
    try:
        parts = urlsplit(address)
        # Also refuses a user name, a password and a port.
        return parts.scheme == "https" and parts.netloc.lower() == HOST
    except ValueError:
        return False


def download(address: str) -> bytes:
    """The iCal text. "from None" keeps the secret address out of any error log."""
    if not is_allowed(address):
        raise CalendarError(WRONG_ADDRESS)
    try:
        with httpx2.Client(timeout=TIMEOUT_SECONDS, follow_redirects=False) as client:
            response = client.get(address)
    except httpx2.RequestError:
        raise CalendarError(NO_ANSWER) from None
    if response.status_code == 429 or response.status_code >= 500:
        raise CalendarError(NO_ANSWER)
    if response.status_code != 200:
        raise CalendarError(WRONG_ADDRESS)
    return response.content


def midnight(day: date, zone: ZoneInfo) -> datetime:
    return datetime.combine(day, time(), zone).astimezone(UTC)


def to_utc(moment: date | datetime, zone: ZoneInfo) -> datetime:
    """All-day events, and times without a zone, are on the user's own clock."""
    if not isinstance(moment, datetime):
        return midnight(moment, zone)
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=zone)
    return moment.astimezone(UTC)


def parse_events(ics: bytes, first: date, last: date, zone: ZoneInfo) -> list[Event]:
    """The events from the first to the last day, with repeating ones worked out."""
    try:
        found = recurring_ical_events.of(
            Calendar.from_ical(ics), skip_bad_series=True
        ).between(
            # A day more on both sides, as a day starts elsewhere at another time.
            first - timedelta(days=1),
            last + timedelta(days=2),
        )
        events = [
            Event(
                title=str(event.get("SUMMARY", "")).strip() or "(No title)",
                start=to_utc(event.start, zone),
                end=to_utc(event.end, zone),
                is_busy=str(event.get("TRANSP", "")).upper() != "TRANSPARENT",
            )
            for event in found
            # The library also returns the cancelled ones.
            if str(event.get("STATUS", "")).upper() != "CANCELLED"
        ]
    # The libraries raise many kinds of errors, and their text can hold private events.
    except Exception:
        raise CalendarError(UNREADABLE) from None
    start, end = midnight(first, zone), midnight(last + timedelta(days=1), zone)
    return [event for event in events if event.start < end and event.end >= start]


def read_events(
    first: date, last: date, zone: ZoneInfo
) -> tuple[list[Event], list[str]]:
    """The events of all calendars, and a message for each one that cannot be read."""
    if is_demo():
        return parse_events(demo_calendar(date.today()), first, last, zone), []
    sources = addresses()
    if not sources:
        return [], [NOT_SET]

    def read(address: str) -> list[Event] | CalendarError:
        try:
            return parse_events(download(address), first, last, zone)
        except CalendarError as error:
            return error

    with ThreadPoolExecutor() as pool:
        results = list(pool.map(read, sources))
    events, problems = [], []
    for number, result in enumerate(results, start=1):
        if isinstance(result, CalendarError):
            which = f"Calendar {number} of {len(sources)}: " if len(sources) > 1 else ""
            problems.append(f"{which}{result}")
        else:
            events += result
    return events, problems


def show_on(day: date, event: Event, zone: ZoneInfo) -> tuple[int, str] | None:
    """The place in the day and the time to show, or None if it is not on that day."""
    start, end = midnight(day, zone), midnight(day + timedelta(days=1), zone)
    # An event without a length is on the day it starts.
    if event.start >= end or max(event.end, event.start + timedelta(seconds=1)) <= start:
        return None
    if event.start >= start and not (event.start == start and event.end >= end):
        local = event.start.astimezone(zone)
        return 2 + local.hour * 60 + local.minute, f"{local:%H:%M}"
    if event.end >= end:
        return 0, "All day"
    return 1, f"Until {event.end.astimezone(zone):%H:%M}"


def show_week(monday: date, events: list[Event], zone: ZoneInfo) -> list[ShownEvent]:
    """Every event on each day it covers, in the order of the day."""
    shown = []
    for day in (monday + timedelta(days=count) for count in range(7)):
        found = [(place, event) for event in events if (place := show_on(day, event, zone))]
        found.sort(key=lambda item: (item[0][0], item[1].start, item[1].title))
        shown += [
            ShownEvent(day=day, time=text, title=event.title)
            for (_, text), event in found
        ]
    return shown


@router.get("/calendar/status")
def read_status(user: CurrentUser) -> CalendarStatus:
    """Whether there is an address or demo mode, without asking Google."""
    return CalendarStatus(isSetUp=is_demo() or bool(addresses()))


@router.get("/calendar")
def read_week(
    monday: date, timeZone: ZoneInfo, user: CurrentUser, response: Response
) -> CalendarWeek:
    # Keeps the events out of the browser's cache on disk.
    response.headers["Cache-Control"] = "no-store"
    events, problems = read_events(monday, monday + timedelta(days=6), timeZone)
    try:
        free_time_hours()
    except CalendarError as error:
        problems.append(str(error))
    return CalendarWeek(
        demo=is_demo(), events=show_week(monday, events, timeZone), problems=problems
    )
