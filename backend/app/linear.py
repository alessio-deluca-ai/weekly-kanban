"""Reads the user's open Linear tasks. Nothing here is ever saved."""

import os
from datetime import date
from typing import Annotated

import httpx2
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, StringConstraints, ValidationError

from app.auth import CurrentUser
from app.linear_demo import demo_tasks

router = APIRouter(prefix="/api")

API_URL = "https://api.linear.app/graphql"
TIMEOUT_SECONDS = 15

CLOSED_TYPES = ["completed", "canceled", "duplicate"]

# 250 is the most Linear returns per page.
QUERY = """
query OpenTasks($after: String, $closed: [String!]) {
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
        state { name type }
      }
      pageInfo { hasNextPage endCursor }
    }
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


class Task(BaseModel):
    identifier: str
    title: str
    # Opened by a click, so it must not lead anywhere else.
    url: Annotated[str, StringConstraints(pattern=r"^https://linear\.app/")]
    priority: int
    priorityLabel: str
    dueDate: date | None
    state: Status


class PageInfo(BaseModel):
    hasNextPage: bool
    endCursor: str | None


class IssuePage(BaseModel):
    nodes: list[Task]
    pageInfo: PageInfo


class Viewer(BaseModel):
    assignedIssues: IssuePage


class Data(BaseModel):
    viewer: Viewer


class Answer(BaseModel):
    data: Data


class LinearStatus(BaseModel):
    isSetUp: bool


class LinearTasks(BaseModel):
    demo: bool
    tasks: list[Task]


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


def fetch_page(client: httpx2.Client, after: str | None) -> IssuePage:
    variables = {"after": after, "closed": CLOSED_TYPES}
    # "from None" keeps the request, and the key in it, out of any error log.
    try:
        response = client.post(API_URL, json={"query": QUERY, "variables": variables})
    except httpx2.RequestError:
        raise LinearError(NO_ANSWER) from None
    check_errors(response)
    try:
        return Answer.model_validate_json(response.content).data.viewer.assignedIssues
    except ValidationError:
        raise LinearError(UNREADABLE) from None


def api_key() -> str:
    return os.environ.get("LINEAR_API_KEY", "").strip()


def is_demo() -> bool:
    return os.environ.get("LINEAR_DEMO") == "1"


def app_url(url: str) -> str:
    """The same page in the Linear app. The url is already checked to be on linear.app."""
    return "linear" + url.removeprefix("https")


def fetch_tasks() -> list[Task]:
    """All open tasks, page by page."""
    key = api_key()
    if not key:
        raise LinearError(NO_KEY)
    # Such a key cannot be sent, and the error would contain it.
    if not (key.isascii() and key.isprintable()):
        raise LinearError(WRONG_KEY)

    tasks: dict[str, Task] = {}
    after = None
    with httpx2.Client(
        headers={"Authorization": key}, timeout=TIMEOUT_SECONDS
    ) as client:
        while True:
            page = fetch_page(client, after)
            # By ID, as a task can move to the next page between two requests.
            tasks |= {task.identifier: task for task in page.nodes}
            if not page.pageInfo.hasNextPage:
                return list(tasks.values())
            if page.pageInfo.endCursor in (None, after):
                raise LinearError(UNREADABLE)
            after = page.pageInfo.endCursor


def urgency(task: Task) -> tuple[int, date, str]:
    """Most urgent first, then the earliest due date. Priority 0 means none."""
    return task.priority or 5, task.dueDate or date.max, task.identifier


def open_tasks() -> list[Task]:
    """The user's open tasks, or the invented ones in demo mode, most urgent first."""
    if is_demo():
        tasks = [Task.model_validate(task) for task in demo_tasks()]
    else:
        tasks = fetch_tasks()
    return sorted(tasks, key=urgency)


@router.get("/linear/status")
def read_status(user: CurrentUser) -> LinearStatus:
    """Whether there is a key or demo mode, without asking Linear."""
    return LinearStatus(isSetUp=is_demo() or bool(api_key()))


@router.get("/linear")
def read_tasks(user: CurrentUser, response: Response) -> LinearTasks:
    # Keeps the tasks out of the browser's cache on disk.
    response.headers["Cache-Control"] = "no-store"
    try:
        tasks = open_tasks()
    except LinearError as error:
        raise HTTPException(status_code=502, detail=str(error)) from None
    if os.environ.get("LINEAR_OPEN_IN_APP") == "1":
        tasks = [task.model_copy(update={"url": app_url(task.url)}) for task in tasks]
    return LinearTasks(demo=is_demo(), tasks=tasks)
