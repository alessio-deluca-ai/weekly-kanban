"""Invented tasks for demo mode, in the shape Linear sends them."""

from datetime import date, timedelta
from typing import Any

PRIORITIES = ["No priority", "Urgent", "High", "Medium", "Low"]
STATUSES = {
    "Triage": ("triage", 0),
    "Backlog": ("backlog", 0),
    "Todo": ("unstarted", 1),
    "In Progress": ("started", 2),
    "In Review": ("started", 3),
}

# Title, status, priority, and days until it is due.
TASKS: list[tuple[str, str, int, int | None]] = [
    ("Sort the feedback from the bakery visit", "Triage", 0, None),
    ("Compare prices for new delivery boxes", "Backlog", 4, None),
    ("Collect ideas for the summer menu", "Backlog", 3, 45),
    ("Write a guide for new volunteers", "Backlog", 0, None),
    ("Order flour for the next month", "Todo", 1, 3),
    ("Call the printer about the flyers", "Todo", 2, -2),
    ("Plan the team lunch", "Todo", 4, 12),
    ("Update the opening hours on the website", "Todo", 3, None),
    ("Repair the shelf in the store room", "In Progress", 2, -6),
    ("Draw the new window display", "In Progress", 3, 7),
    ("Test the online order form", "In Review", 1, 5),
    ("Check the text of the newsletter", "In Review", 3, 9),
]


def demo_issues() -> list[dict[str, Any]]:
    today = date.today()
    issues = []
    for number, (title, status, priority, days) in enumerate(TASKS, start=1):
        type, position = STATUSES[status]
        issues.append(
            {
                "identifier": f"DEMO-{number}",
                "title": title,
                "url": f"https://linear.app/demo/issue/DEMO-{number}",
                "priority": priority,
                "priorityLabel": PRIORITIES[priority],
                "dueDate": None if days is None else today + timedelta(days=days),
                "state": {"name": status, "type": type, "position": position},
            }
        )
    return issues
