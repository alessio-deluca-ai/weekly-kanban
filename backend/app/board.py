from collections import Counter

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, model_validator

from app import db
from app.auth import CurrentUser

router = APIRouter(prefix="/api")


class Card(BaseModel):
    id: str
    title: str
    details: str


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


@router.get("/board")
def get_board(user: CurrentUser) -> Board:
    return Board.model_validate_json(db.load_board(user.username))


@router.put("/board", status_code=204)
def put_board(board: Board, user: CurrentUser) -> None:
    if board.column_ids() != get_board(user).column_ids():
        raise HTTPException(
            status_code=422, detail="Columns cannot be added, removed or reordered"
        )
    db.save_board(user.username, board.model_dump_json())
