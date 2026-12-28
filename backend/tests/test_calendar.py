"""The calendar in the week and in the chat. Every calendar here is invented."""

import json
import logging
from datetime import UTC, date, datetime
from functools import partial

import httpx2
import pytest
from fastapi.testclient import TestClient

from app import chat, google_calendar
from app.board import Board
from app.chat import to_ai_board
from app.google_calendar import (
    NO_ANSWER,
    NOT_SET,
    UNREADABLE,
    WRONG_ADDRESS,
    WRONG_HOURS,
)
from app.main import app
from conftest import BOARD, get_board

SECRET = "private-invented-secret"
ADDRESS = f"https://calendar.google.com/calendar/ical/invented/{SECRET}/basic.ics"
ROME = "Europe/Rome"
MONDAY = "2026-12-28"


def event(title, start, end, *more, uid=None):
    lines = [f"UID:{uid or title}", "DTSTAMP:20260101T000000Z", f"SUMMARY:{title}"]
    lines += ["LOCATION:Secret place", "DESCRIPTION:Secret note"]
    lines += ["ATTENDEE:mailto:guest@localhost", f"DTSTART{start}", f"DTEND{end}"]
    return "\r\n".join(["BEGIN:VEVENT", *lines, *more, "END:VEVENT"])


def rome(day, clock):
    return f";TZID=Europe/Rome:{day}T{clock}00"


def calendar(*events):
    head = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Invented//EN"]
    return "\r\n".join([*head, *events, "END:VCALENDAR", ""]).encode()


@pytest.fixture
def google(monkeypatch):
    """Answer calendar requests with a handler or a calendar, not with the network."""
    real_client = httpx2.Client

    def use(answer, address=ADDRESS):
        monkeypatch.setenv("GOOGLE_CALENDAR_ICS_URL", address)
        requests = []

        def handler(request):
            requests.append(request)
            if callable(answer):
                return answer(request)
            return httpx2.Response(200, content=answer)

        transport = httpx2.MockTransport(handler)
        fake = partial(real_client, transport=transport)
        monkeypatch.setattr(google_calendar.httpx2, "Client", fake)
        return requests

    return use


@pytest.fixture
def ai_gets(monkeypatch):
    """What the AI receives, and its answer. It is 14:20 in Rome on 28 December 2026."""

    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 12, 28, 13, 20, 30, tzinfo=UTC).astimezone(tz)

    monkeypatch.setattr(chat, "datetime", Clock)
    sent = []
    answer = {"reply": "Hi", "board": None, "dateChanges": []}

    # Not through the network client, which the calendar tests replace.
    def ask(system, messages, answer_type):
        sent.append(system + json.dumps(messages))
        return answer_type.model_validate(answer)

    monkeypatch.setattr(chat.ai, "ask", ask)
    return sent, answer


def week(client, monday=MONDAY, zone=ROME):
    response = client.get("/api/calendar", params={"monday": monday, "timeZone": zone})
    assert response.status_code == 200, response.text
    return response.json()


def shown(client, monday=MONDAY, zone=ROME):
    result = week(client, monday, zone)
    assert result["problems"] == []
    return [(e["day"][5:], e["time"], e["title"]) for e in result["events"]]


def ask(client, zone=ROME, today=MONDAY):
    body = {"question": "When am I free?", "today": today, "calendarTimeZone": zone}
    return client.post(f"{BOARD}/chat", json=body)


def lines(sent, heading):
    """The lines under a heading of the calendar the AI gets."""
    text = sent.split("<calendar>")[1].split("</calendar>")[0]
    rest = text.split(f"{heading}:\n")[1].splitlines()
    end = next(i for i, line in enumerate(rest) if not line.startswith("- "))
    return [line.removeprefix("- ") for line in rest[:end]]


# A meeting every Monday, moved once and cancelled once.
SERIES = [
    event(
        "Weekly", rome("20261207", "1000"), rome("20261207", "1100"),
        "RRULE:FREQ=WEEKLY", uid="w",
    ),
    event(
        "Weekly moved", rome("20261229", "1500"), rome("20261229", "1600"),
        "RECURRENCE-ID;TZID=Europe/Rome:20261228T100000", uid="w",
    ),
    event(
        "Weekly", rome("20270104", "1000"), rome("20270104", "1100"),
        "RECURRENCE-ID;TZID=Europe/Rome:20270104T100000", "STATUS:CANCELLED", uid="w",
    ),
]  # fmt: skip


def test_needs_a_session():
    with TestClient(app) as anonymous:
        assert anonymous.get("/api/calendar/status").status_code == 401
        params = {"monday": MONDAY, "timeZone": ROME}
        assert anonymous.get("/api/calendar", params=params).status_code == 401


def test_one_date_moved_and_one_cancelled(client, google, ai_gets):
    google(calendar(*SERIES))
    assert shown(client, "2026-12-21") == [("12-21", "10:00", "Weekly")]
    assert shown(client) == [("12-29", "15:00", "Weekly moved")]
    assert shown(client, "2027-01-04") == []
    assert shown(client, "2027-01-11") == [("01-11", "10:00", "Weekly")]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == ["Tue 29 Dec, 15:00 to 16:00"]
    assert lines(ai_gets[0][0], "Busy, next week") == ["never"]


def test_a_date_taken_out_of_a_series(client, google):
    google(calendar(event(
        "Weekly", rome("20261221", "1000"), rome("20261221", "1100"),
        "RRULE:FREQ=WEEKLY", "EXDATE;TZID=Europe/Rome:20261228T100000",
    )))  # fmt: skip
    assert shown(client) == []


def test_summer_and_winter_time(client, google, ai_gets):
    google(calendar(
        event("Rome", rome("20260301", "1000"), rome("20260301", "1100"), "RRULE:FREQ=WEEKLY"),
        event("UTC", ":20260301T090000Z", ":20260301T093000Z", "RRULE:FREQ=WEEKLY"),
    ))  # fmt: skip
    # Sundays: before and after the clocks change on 29 March and 25 October.
    assert shown(client, "2026-03-16") == [("03-22", "10:00", "Rome"), ("03-22", "10:00", "UTC")]
    assert shown(client, "2026-03-23") == [("03-29", "10:00", "Rome"), ("03-29", "11:00", "UTC")]
    assert shown(client, "2026-10-19") == [("10-25", "10:00", "Rome"), ("10-25", "10:00", "UTC")]
    ask(client, today="2026-03-28")
    free = lines(ai_gets[0][0], "Free, this week, from today")
    assert free[-1] == "Sun 29 Mar: 7 h 30 min (09:00 to 10:00, 11:30 to 18:00)"


@pytest.mark.parametrize(
    ("day", "hours"), [("2026-03-29", "22 h 59 min"), ("2026-10-25", "24 h 59 min")]
)
def test_a_day_with_a_clock_change_has_other_hours(
    client, google, ai_gets, monkeypatch, day, hours
):
    monkeypatch.setenv("FREE_TIME_HOURS", "00:00-23:59")
    google(calendar())
    ask(client, today=f"{day[:-2]}{int(day[-2:]) - 1}")
    assert hours in lines(ai_gets[0][0], "Free, this week, from today")[-1]


def test_over_midnight(client, google, ai_gets):
    google(calendar(event("Night", rome("20261230", "2300"), rome("20261231", "0130"))))
    assert shown(client) == [
        ("12-30", "23:00", "Night"),
        ("12-31", "Until 01:30", "Night"),
    ]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == [
        "Wed 30 Dec, 23:00 to 24:00",
        "Thu 31 Dec, 00:00 to 01:30",
    ]


def test_until_midnight_is_only_on_its_own_day(client, google):
    google(calendar(event("Late", rome("20261230", "2200"), rome("20261231", "0000"))))
    assert shown(client) == [("12-30", "22:00", "Late")]


def test_all_day_and_several_days(client, google, ai_gets):
    google(calendar(
        event("Fair", ";VALUE=DATE:20261231", ";VALUE=DATE:20270102"),
        # It began last week.
        event("Trip", rome("20261226", "1200"), rome("20261229", "0800")),
        event("Early", rome("20261231", "0000"), rome("20261231", "0030")),
    ))  # fmt: skip
    assert shown(client) == [
        ("12-28", "All day", "Trip"),
        ("12-29", "Until 08:00", "Trip"),
        ("12-31", "All day", "Fair"),
        ("12-31", "00:00", "Early"),
        ("01-01", "All day", "Fair"),
    ]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == [
        "Mon 28 Dec, all day",
        "Tue 29 Dec, 00:00 to 08:00",
        "Thu 31 Dec, all day",
        "Fri 1 Jan, all day",
    ]
    assert "Thu 31 Dec: 0 h 00 min" in lines(ai_gets[0][0], "Free, this week, from today")


@pytest.mark.parametrize("zone", [ROME, "America/New_York", "Asia/Tokyo"])
def test_an_all_day_event_stays_on_its_day_everywhere(client, google, zone):
    google(calendar(event("Fair", ";VALUE=DATE:20261231", ";VALUE=DATE:20270101")))
    assert shown(client, zone=zone) == [("12-31", "All day", "Fair")]


def test_another_time_zone(client, google, ai_gets):
    new_york = ";TZID=America/New_York:20261229T"
    google(calendar(event("Call", f"{new_york}200000", f"{new_york}210000")))
    assert shown(client) == [("12-30", "02:00", "Call")]
    assert shown(client, zone="America/New_York") == [("12-29", "20:00", "Call")]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == ["Wed 30 Dec, 02:00 to 03:00"]


def test_in_time_order(client, google):
    google(calendar(
        event("Third", rome("20261228", "1600"), rome("20261228", "1700")),
        event("First", ";VALUE=DATE:20261228", ";VALUE=DATE:20261229"),
        event("Second", rome("20261228", "0900"), rome("20261228", "1000")),
    ))  # fmt: skip
    assert [title for *_, title in shown(client)] == ["First", "Second", "Third"]


def test_a_free_event_is_shown_but_not_busy(client, google, ai_gets):
    google(calendar(event(
        "Concert", rome("20261229", "1000"), rome("20261229", "1200"),
        "TRANSP:TRANSPARENT",
    )))  # fmt: skip
    assert shown(client) == [("12-29", "10:00", "Concert")]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == ["never"]


def test_free_time_is_worked_out_by_the_app(client, google, ai_gets):
    google(calendar(
        # Two that overlap count once, and what is outside the hours not at all.
        event("A", rome("20261229", "1430"), rome("20261229", "1515")),
        event("B", rome("20261229", "1500"), rome("20261229", "1600")),
        event("C", rome("20261229", "0700"), rome("20261229", "0930")),
        event("Today", rome("20261228", "1500"), rome("20261228", "1530")),
    ))  # fmt: skip
    ask(client)
    system = ai_gets[0][0]
    assert lines(system, "Busy, this week") == [
        "Mon 28 Dec, 15:00 to 15:30",
        "Tue 29 Dec, 07:00 to 09:30",
        "Tue 29 Dec, 14:30 to 16:00",
    ]
    free = lines(system, "Free, this week, from today")
    # It is 14:20, so the morning of today does not count.
    assert free[0] == (
        "Mon 28 Dec (today, from now): 3 h 10 min (14:20 to 15:00, 15:30 to 18:00)"
    )
    assert free[1] == "Tue 29 Dec: 7 h 00 min (09:30 to 14:30, 16:00 to 18:00)"
    assert len(free) == len(lines(system, "Free, next week, from today")) == 7
    order = system.split("this week from most to least free: ")[1].splitlines()[0]
    assert order.startswith("Wed 30 Dec 9 h 00 min, ")
    assert order.endswith("Tue 29 Dec 7 h 00 min, Mon 28 Dec 3 h 10 min")


def test_days_that_are_over_have_no_free_time(client, google, ai_gets):
    google(calendar())
    ask(client, today="2027-01-02")
    free = lines(ai_gets[0][0], "Free, this week, from today")
    assert [line[:10] for line in free] == ["Sat 2 Jan ", "Sun 3 Jan:"]


def test_the_ai_gets_hours_only(client, google, ai_gets):
    google(calendar(*SERIES, event("Doctor", rome("20261230", "1000"), rome("20261230", "1100"))))
    assert "Doctor" in client.get(
        "/api/calendar", params={"monday": MONDAY, "timeZone": ROME}
    ).text
    ask(client)
    sent = ai_gets[0][0]
    assert "Wed 30 Dec, 10:00 to 11:00" in sent
    for private in ("Doctor", "Weekly", "Secret", "guest@", SECRET, "calendar.google.com"):
        assert private not in sent


def test_the_week_has_no_place_people_or_notes(client, google):
    google(calendar(*SERIES))
    text = json.dumps(week(client))
    for private in ("Secret", "guest@", SECRET, "calendar.google.com"):
        assert private not in text


def test_switched_off_nothing_is_read_or_sent(client, google, ai_gets):
    requests = google(calendar(*SERIES))
    assert ask(client, zone=None).status_code == 200
    body = {"question": "When am I free?", "today": MONDAY}
    assert client.post(f"{BOARD}/chat", json=body).status_code == 200
    assert requests == []
    for sent in ai_gets[0]:
        assert "<calendar>" not in sent
        assert "15:00" not in sent
        assert "calendar is switched off" in sent


def test_several_addresses(client, google, ai_gets):
    one = calendar(event("One", rome("20261229", "1000"), rome("20261229", "1100")))
    two = calendar(event("Two", rome("20261229", "0900"), rome("20261229", "1000")))
    google(
        lambda request: httpx2.Response(200, content=two if b"two" in request.url.raw_path else one),
        f"{ADDRESS} , https://calendar.google.com/two.ics,",
    )
    assert [title for *_, title in shown(client)] == ["Two", "One"]
    ask(client)
    assert lines(ai_gets[0][0], "Busy, this week") == ["Tue 29 Dec, 09:00 to 11:00"]


def test_one_of_several_cannot_be_read(client, google, ai_gets):
    good = calendar(event("Good", rome("20261229", "1000"), rome("20261229", "1100")))
    google(
        lambda request: httpx2.Response(404)
        if b"two" in request.url.raw_path
        else httpx2.Response(200, content=good),
        f"{ADDRESS},https://calendar.google.com/two.ics",
    )
    result = week(client)
    assert result["problems"] == [f"Calendar 2 of 2: {WRONG_ADDRESS}"]
    assert [e["title"] for e in result["events"]] == ["Good"]
    # The free time would be wrong, so the AI gets no part of the calendar.
    response = ask(client)
    assert response.json()["calendarProblem"] == f"Calendar 2 of 2: {WRONG_ADDRESS}"
    assert "<calendar>" not in ai_gets[0][0]


def fail(request):
    raise httpx2.ConnectError(f"Failed for {request.url}")


FAILURES = [
    (lambda request: httpx2.Response(404, text=str(request.url)), WRONG_ADDRESS),
    (lambda request: httpx2.Response(302, headers={"Location": "https://example.com/"}), WRONG_ADDRESS),
    (lambda request: httpx2.Response(503, text=str(request.url)), NO_ANSWER),
    (lambda request: httpx2.Response(429), NO_ANSWER),
    (fail, NO_ANSWER),
    (lambda request: httpx2.Response(200, text=f"<html>{request.url}</html>"), UNREADABLE),
]


@pytest.mark.parametrize(("answer", "message"), FAILURES)
def test_messages_never_hold_the_address(client, google, ai_gets, caplog, answer, message):
    caplog.set_level(logging.DEBUG)
    requests = google(answer)
    result = week(client)
    assert result == {"demo": False, "events": [], "problems": [message]}
    response = ask(client)
    assert response.json()["calendarProblem"] == message
    # A redirect is not followed.
    assert {request.url.host for request in requests} == {"calendar.google.com"}
    for text in (json.dumps(result), response.text, caplog.text, ai_gets[0][0]):
        assert SECRET not in text


def test_the_address_is_not_logged_when_all_is_well(client, google, caplog):
    caplog.set_level(logging.DEBUG)
    google(calendar(*SERIES))
    shown(client)
    assert SECRET not in caplog.text


@pytest.mark.parametrize(
    "address",
    [
        f"http://calendar.google.com/{SECRET}.ics",
        f"https://example.com/{SECRET}.ics",
        f"https://calendar.google.com.example.com/{SECRET}.ics",
        f"https://calendar.google.com@localhost/{SECRET}.ics",
        f"https://example.com/calendar.google.com/{SECRET}.ics",
        f"https://calendar.google.com:8443/{SECRET}.ics",
        f"webcal://calendar.google.com/{SECRET}.ics",
        f"file:///{SECRET}",
        f'"{ADDRESS}"',
        f"https://[calendar.google.com/{SECRET}",
        f"https://calendar.google.com/{SECRET} é.ics",
    ],
)
def test_other_addresses_are_refused(client, google, address):
    requests = google(calendar(*SERIES), address)
    result = week(client)
    assert result["problems"] == [WRONG_ADDRESS]
    assert SECRET not in json.dumps(result)
    assert requests == []


def test_the_chat_works_without_the_calendar(client, google, ai_gets):
    """A card can still be moved when Google does not answer."""
    google(fail)
    board = to_ai_board(Board(**get_board(client))).model_dump(mode="json")
    board["columns"][3]["cards"].append(board["columns"][0]["cards"].pop(0))
    ai_gets[1]["board"] = board
    response = ask(client)
    assert response.status_code == 200
    assert response.json()["calendarProblem"] == NO_ANSWER
    assert get_board(client)["columns"][3]["cardIds"][-1] == "card-1"
    sent = ai_gets[0][0]
    assert "calendar could not be read" in sent
    assert "never guess" in sent
    assert "<calendar>" not in sent


@pytest.mark.parametrize(
    ("answer", "zone", "is_sent"),
    [(calendar(), ROME, True), (fail, ROME, False), (calendar(), None, False)],
)
def test_earlier_messages_may_repeat_the_calendar(
    client, google, ai_gets, answer, zone, is_sent
):
    google(answer)
    history = [
        {"role": "user", "content": "Plain question"},
        {"role": "assistant", "content": "Plain answer"},
        {"role": "user", "content": "Am I free?", "withCalendar": True},
        {"role": "assistant", "content": "Busy at 10:00", "withCalendar": True},
    ]
    body = {"question": "And now?", "history": history, "today": MONDAY}
    client.post(f"{BOARD}/chat", json={**body, "calendarTimeZone": zone})
    sent = ai_gets[0][0]
    assert "Plain answer" in sent
    assert ("Busy at 10:00" in sent) is ("Am I free?" in sent) is is_sent
    assert "withCalendar" not in sent


def test_no_problem_when_all_is_well(client, google, ai_gets):
    google(calendar(*SERIES))
    assert ask(client).json()["calendarProblem"] is None


def test_not_set(client, ai_gets):
    assert client.get("/api/calendar/status").json() == {"isSetUp": False}
    assert week(client)["problems"] == [NOT_SET]
    assert ask(client).json()["calendarProblem"] == NOT_SET


def test_status_does_not_ask_google(client, google):
    requests = google(calendar())
    assert client.get("/api/calendar/status").json() == {"isSetUp": True}
    assert requests == []


@pytest.mark.parametrize(
    ("hours", "free"),
    [
        ("", "9 h 00 min (09:00 to 18:00)"),
        ("08:30-20:00", "11 h 30 min (08:30 to 20:00)"),
        (" 10:00 - 12:00 ", "2 h 00 min (10:00 to 12:00)"),
    ],
)
def test_free_time_hours(client, google, ai_gets, monkeypatch, hours, free):
    monkeypatch.setenv("FREE_TIME_HOURS", hours)
    google(calendar())
    assert ask(client).json()["calendarProblem"] is None
    assert f"Tue 29 Dec: {free}" in ai_gets[0][0]


@pytest.mark.parametrize(
    "hours", ["9-18", "09:00", "18:00-09:00", "09:00-09:00", "09:00-25:00", "morning"]
)
def test_wrong_free_time_hours(client, google, ai_gets, monkeypatch, hours):
    monkeypatch.setenv("FREE_TIME_HOURS", hours)
    google(calendar(*SERIES))
    result = week(client)
    assert result["problems"] == [WRONG_HOURS]
    assert "09:00-18:00" in WRONG_HOURS
    # The events are still shown, and the chat still works.
    assert len(result["events"]) == 1
    response = ask(client)
    assert response.status_code == 200
    assert response.json()["calendarProblem"] == WRONG_HOURS
    assert "<calendar>" not in ai_gets[0][0]


def test_nothing_is_saved(client, google, database, tmp_path):
    google(calendar(*SERIES))
    shown(client)
    files = [path for path in tmp_path.rglob("*") if path.is_file()]
    assert [path.name for path in files] == [database.name]
    assert b"Weekly" not in database.read_bytes()


def test_demo_mode_never_asks_google(client, google, ai_gets, monkeypatch):
    requests = google(calendar(*SERIES))
    monkeypatch.setenv("LINEAR_DEMO", "1")
    today = date.today()
    monday = date.fromordinal(today.toordinal() - today.weekday())
    result = week(client, str(monday))
    assert result["demo"] is True
    assert {"Open the bakery", "Bread fair"} <= {e["title"] for e in result["events"]}
    ask(client, today=str(today))
    assert "Bread fair" not in ai_gets[0][0]
    assert requests == []


@pytest.mark.live
def test_live_most_free_time(client, google):
    """The real AI reads the app's sums. Wednesday 30 December has the most time."""
    google(calendar(
        event("Tue", rome("20261229", "0900"), rome("20261229", "1300")),
        event("Wed", rome("20261230", "1000"), rome("20261230", "1030")),
        event("Thu", rome("20261231", "0900"), rome("20261231", "1100")),
        event("Weekend", ";VALUE=DATE:20270101", ";VALUE=DATE:20270104"),
    ))  # fmt: skip
    before = get_board(client)
    body = {
        "question": "Which day this week has the most free time?",
        "today": MONDAY,
        "calendarTimeZone": ROME,
    }
    response = client.post(f"{BOARD}/chat", json=body)
    print(f"\n{response.text}")
    assert response.status_code == 200
    reply = response.json()["reply"]
    assert "Wed" in reply and "8 h" in reply
    assert get_board(client) == before
