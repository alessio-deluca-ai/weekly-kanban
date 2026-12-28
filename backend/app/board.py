from collections import Counter
from datetime import date
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException
from pydantic import (
    BaseModel,
    SerializerFunctionWrapHandler,
    StringConstraints,
    model_serializer,
    model_validator,
)

from app import db
from app.auth import CurrentUser

router = APIRouter(prefix="/api")


class Card(BaseModel):
    id: str
    title: str
    details: str
    dueDate: date | None = None

    @model_serializer(mode="wrap")
    def leave_out_no_date(self, dump: SerializerFunctionWrapHandler) -> dict[str, Any]:
        """Boards saved before cards had due dates do not have the field either."""
        card = dump(self)
        if self.dueDate is None:
            del card["dueDate"]
        return card


class Column(BaseModel):
    id: str
    title: str
    cardIds: list[str]


class Board(BaseModel):
    columns: list[Column]
    cards: dict[str, Card]

    @model_validator(mode="after")
    def check_cards(self) -> "Board":
        if any(key != card.id for key, card in self.cards.items()):
            raise ValueError("Each card must be keyed by its own id")
        listed = Counter(id for column in self.columns for id in column.cardIds)
        if listed != Counter(self.cards.keys()):
            raise ValueError("Each card must be in exactly one column, once")
        return self

    def column_ids(self) -> list[str]:
        return [column.id for column in self.columns]


class BoardName(BaseModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]


class BoardSummary(BaseModel):
    id: int
    name: str


class NamedBoard(BoardSummary):
    board: Board


NOT_FOUND = HTTPException(status_code=404, detail="Board not found")


def load_board(username: str, board_id: int) -> tuple[str, str]:
    """The board's name and stored JSON, or a 404 if the user has no such board."""
    row = db.load_board(username, board_id)
    if row is None:
        raise NOT_FOUND
    return row


def empty_board() -> Board:
    """The demo board's columns, without its cards."""
    demo = Board.model_validate_json(db.SEED_BOARD.read_text())
    columns = [column.model_copy(update={"cardIds": []}) for column in demo.columns]
    return Board(columns=columns, cards={})


def check_change(board: Board, current: Board) -> None:
    """Raise ValueError if the current board cannot be replaced by this one."""
    if board.column_ids() != current.column_ids():
        raise ValueError("Columns cannot be added, removed or reordered")
    if not all(item.title.strip() for item in [*board.columns, *board.cards.values()]):
        raise ValueError("Titles cannot be blank")
    # Linear tasks are shown next to the cards, but must never be saved with them.
    if any(not id.startswith("card-") for id in board.cards.keys() - current.cards.keys()):
        raise ValueError("Only the board's own cards can be saved")


@router.get("/boards")
def list_boards(user: CurrentUser) -> list[BoardSummary]:
    return [
        BoardSummary(id=board_id, name=name)
        for board_id, name in db.list_boards(user.username)
    ]


@router.post("/boards", status_code=201)
def create_board(new: BoardName, user: CurrentUser) -> BoardSummary:
    board_id = db.create_board(
        user.username, new.name, empty_board().model_dump_json()
    )
    return BoardSummary(id=board_id, name=new.name)


@router.get("/boards/{board_id}")
def get_board(board_id: int, user: CurrentUser) -> NamedBoard:
    name, stored = load_board(user.username, board_id)
    return NamedBoard(id=board_id, name=name, board=Board.model_validate_json(stored))


@router.put("/boards/{board_id}", status_code=204)
def put_board(board_id: int, board: Board, user: CurrentUser) -> None:
    _, stored = load_board(user.username, board_id)
    try:
        check_change(board, Board.model_validate_json(stored))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not db.save_board(user.username, board_id, board.model_dump_json()):
        raise NOT_FOUND


@router.patch("/boards/{board_id}", status_code=204)
def rename_board(board_id: int, new: BoardName, user: CurrentUser) -> None:
    if not db.rename_board(user.username, board_id, new.name):
        raise NOT_FOUND


@router.delete("/boards/{board_id}", status_code=204)
def delete_board(board_id: int, user: CurrentUser) -> None:
    if not db.delete_board(user.username, board_id):
        raise NOT_FOUND
