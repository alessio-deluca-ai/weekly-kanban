"""The read-only board of the user's open Linear tasks. Nothing here is ever saved."""

import os
from datetime import date
from typing import Annotated

import httpx2
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, StringConstraints, ValidationError

from app.auth import CurrentUser
from app.linear_demo import demo_issues

router = APIRouter(prefix="/api")

API_URL = "https://api.linear.app/graphql"
TIMEOUT_SECONDS = 15

# Linear's fixed order of status types. Within a type, the position decides.
OPEN_TYPES = ["triage", "backlog", "unstarted", "started"]
CLOSED_TYPES = ["completed", "canceled", "duplicate"]
# These columns show even when they are empty.
ALWAYS_SHOWN = {"Backlog": "backlog", "Todo": "unstarted", "In Progress": "started"}

# 250 is the most Linear returns per page.
QUERY = """
query OpenTasks($after: String, $closed: [String!], $alwaysShown: [String!]) {
  viewer {
    assignedIssues(
      first: 250
      after: $after
      filter: { state: { type: { nin: $closed } } }
    ) {
      nodes {
        identifier
        title
        url
        priority
        priorityLabel
        dueDate
        state { name type position }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
  workflowStates(first: 250, filter: { name: { in: $alwaysShown } }) {
    nodes { name type position }
  }
}
"""

NO_KEY = "LINEAR_API_KEY is not set. Add it to .env and start the app again."
WRONG_KEY = "Linear did not accept the key. Check LINEAR_API_KEY in .env."
TOO_MANY = "Linear is getting too many requests. Please try again in a few minutes."
NO_ANSWER = "Linear is not answering. Please try again later."
UNREADABLE = "Linear sent an answer this app cannot read."


class LinearError(Exception):
    """Linear could not be read. The message is safe to show to the user."""


class Status(BaseModel):
    name: str
    type: str
    position: float


class Task(BaseModel):
    identifier: str
    title: str
    # Opened by a click, so it must not lead anywhere else.
    url: Annotated[str, StringConstraints(pattern=r"^https://linear\.app/")]
    priority: int
    priorityLabel: str
    dueDate: date | None


class Issue(Task):
    state: Status


class PageInfo(BaseModel):
    hasNextPage: bool
    endCursor: str | None


class IssuePage(BaseModel):
    nodes: list[Issue]
    pageInfo: PageInfo


class Viewer(BaseModel):
    assignedIssues: IssuePage


class StatusList(BaseModel):
    nodes: list[Status]


class Data(BaseModel):
    viewer: Viewer
    workflowStates: StatusList


class Answer(BaseModel):
    data: Data


class TaskColumn(BaseModel):
    title: str
    tasks: list[Task]


class LinearBoard(BaseModel):
    demo: bool
    columns: list[TaskColumn]


def check_errors(response: httpx2.Response) -> None:
    """Raise LinearError if Linear refused the request, also with a status of 200."""
    if response.status_code >= 500:
        raise LinearError(NO_ANSWER)
    try:
        body = response.json()
        errors = body.get("errors") or []
        codes = {error["extensions"]["code"] for error in errors}
    except (ValueError, AttributeError, KeyError, TypeError):
        errors, codes = [], set()
    if response.status_code == 401 or "AUTHENTICATION_ERROR" in codes:
        raise LinearError(WRONG_KEY)
    if response.status_code == 429 or "RATELIMITED" in codes:
        raise LinearError(TOO_MANY)
    if response.status_code != 200 or errors:
        raise LinearError(UNREADABLE)


def fetch_page(client: httpx2.Client, after: str | None) -> Data:
    variables = {
        "after": after,
        "closed": CLOSED_TYPES,
        "alwaysShown": list(ALWAYS_SHOWN),
    }
    # "from None" keeps the request, and the key in it, out of any error log.
    try:
        response = client.post(API_URL, json={"query": QUERY, "variables": variables})
    except httpx2.RequestError:
        raise LinearError(NO_ANSWER) from None
    check_errors(response)
    try:
        return Answer.model_validate_json(response.content).data
    except ValidationError:
        raise LinearError(UNREADABLE) from None


def fetch_issues() -> tuple[list[Issue], list[Status]]:
    """All open tasks, page by page, and the statuses that always have a column."""
    key = os.environ.get("LINEAR_API_KEY", "").strip()
    if not key:
        raise LinearError(NO_KEY)
    # Such a key cannot be sent, and the error would contain it.
    if not (key.isascii() and key.isprintable()):
        raise LinearError(WRONG_KEY)

    issues: dict[str, Issue] = {}
    after = None
    with httpx2.Client(
        headers={"Authorization": key}, timeout=TIMEOUT_SECONDS
    ) as client:
        while True:
            data = fetch_page(client, after)
            page = data.viewer.assignedIssues
            # By ID, as a task can move to the next page between two requests.
            issues |= {issue.identifier: issue for issue in page.nodes}
            if not page.pageInfo.hasNextPage:
                return list(issues.values()), data.workflowStates.nodes
            if page.pageInfo.endCursor in (None, after):
                raise LinearError(UNREADABLE)
            after = page.pageInfo.endCursor


def column_key(name: str, type: str) -> tuple[str, str]:
    """Teams have their own statuses. Those with the same name share a column."""
    return type, name.casefold()


def urgency(task: Task) -> tuple[int, date, str]:
    """Most urgent first, then the earliest due date. Priority 0 means none."""
    return task.priority or 5, task.dueDate or date.max, task.identifier


def to_columns(issues: list[Issue], statuses: list[Status]) -> list[TaskColumn]:
    titles: dict[tuple[str, str], str] = {}
    positions: dict[tuple[str, str], float] = {}
    tasks: dict[tuple[str, str], list[Task]] = {}

    for name, type in ALWAYS_SHOWN.items():
        titles[column_key(name, type)] = name
    for issue in issues:
        key = column_key(issue.state.name, issue.state.type)
        titles.setdefault(key, issue.state.name)
        tasks.setdefault(key, []).append(Task(**issue.model_dump(exclude={"state"})))
    for status in [*statuses, *(issue.state for issue in issues)]:
        key = column_key(status.name, status.type)
        positions[key] = min(status.position, positions.get(key, status.position))

    def order(key: tuple[str, str]) -> tuple[int, float, str]:
        type, name = key
        rank = OPEN_TYPES.index(type) if type in OPEN_TYPES else len(OPEN_TYPES)
        return rank, positions.get(key, 0), name

    return [
        TaskColumn(title=titles[key], tasks=sorted(tasks.get(key, []), key=urgency))
        for key in sorted(titles, key=order)
    ]


def is_demo() -> bool:
    return os.environ.get("LINEAR_DEMO") == "1"


@router.get("/linear")
def read_linear(user: CurrentUser, response: Response) -> LinearBoard:
    # Keeps the tasks out of the browser's cache on disk.
    response.headers["Cache-Control"] = "no-store"
    if is_demo():
        issues = [Issue.model_validate(issue) for issue in demo_issues()]
        return LinearBoard(demo=True, columns=to_columns(issues, []))
    try:
        issues, statuses = fetch_issues()
    except LinearError as error:
        raise HTTPException(status_code=502, detail=str(error)) from None
    return LinearBoard(demo=False, columns=to_columns(issues, statuses))
