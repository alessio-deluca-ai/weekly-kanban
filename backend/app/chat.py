from datetime import date
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app import ai, db
from app.auth import CurrentUser
from app.board import Board, Card, Column, check_change, load_board

router = APIRouter(prefix="/api")

INSTRUCTIONS = """\
You are the assistant in a Kanban board app. Answer the user's question, and \
change the board when they ask you to.

You can create, edit and move cards, set, change and remove their due dates, and \
rename columns. You cannot delete cards, \
or add, remove or reorder columns. If asked to, say that you cannot.

Put your answer to the user in "reply", as short plain text without Markdown. Refer \
to cards and columns by title, never by id.

If the board does not need to change, set "board" to null. Otherwise set it to the \
whole updated board: every column in the same order, and every card, including those \
you did not change. Keep existing ids exactly as they are, and set the id of a new \
card to null. The order of cards in a column is their order on screen, from the top.

"dueDate" is a day as YYYY-MM-DD, or null for no due date. Copy the due date of every \
card exactly as it is, also when you move or edit the card. In "dateChanges", list the \
ids of the existing cards whose due date the user asked you to set, change or remove, \
and no others. Give a new card a due date only if the user asked for one.

You see only the user's own cards, not their Linear tasks. If asked about those, say so.

The current board, which may have changed since earlier messages:
"""


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1)
    history: list[ChatMessage] = []
    # The day on the user's clock, for questions such as "due tomorrow".
    today: date


class ChatResponse(BaseModel):
    reply: str
    board: Board | None


# Strict output schemas need fixed field names, so the AI sees the cards as a list in
# each column, not keyed by id as in Board.
class AIModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AICard(AIModel):
    id: str | None
    title: str
    details: str
    dueDate: date | None


class AIColumn(AIModel):
    id: str
    title: str
    cards: list[AICard]


class AIBoard(AIModel):
    columns: list[AIColumn]


class AIAnswer(AIModel):
    reply: str
    board: AIBoard | None
    dateChanges: list[str]


def to_ai_board(board: Board) -> AIBoard:
    return AIBoard(
        columns=[
            AIColumn(
                id=column.id,
                title=column.title,
                cards=[
                    AICard(**dict(board.cards[card_id]))
                    for card_id in column.cardIds
                ],
            )
            for column in board.columns
        ]
    )


def from_ai_board(ai_board: AIBoard, current: Board, date_changes: list[str]) -> Board:
    """Convert the AI's board, raising ValueError if it loses or repeats a card.

    An existing card keeps its due date unless it is listed in date_changes, so the AI
    cannot lose or change a date by accident.
    """
    columns = []
    cards = {}
    for ai_column in ai_board.columns:
        card_ids = []
        for ai_card in ai_column.cards:
            # The AI sometimes makes up an id for a new card instead of using null.
            is_new = ai_card.id not in current.cards
            card_id = f"card-{uuid4().hex}" if is_new else ai_card.id
            keeps_date = not is_new and card_id not in date_changes
            cards[card_id] = Card(
                id=card_id,
                title=ai_card.title,
                details=ai_card.details,
                dueDate=current.cards[card_id].dueDate if keeps_date else ai_card.dueDate,
            )
            card_ids.append(card_id)
        columns.append(Column(id=ai_column.id, title=ai_column.title, cardIds=card_ids))
    if not current.cards.keys() <= cards.keys():
        raise ValueError("The AI left out existing cards")
    return Board(columns=columns, cards=cards)


@router.post("/boards/{board_id}/chat")
def chat(board_id: int, request: ChatRequest, user: CurrentUser) -> ChatResponse:
    _, stored = load_board(user.username, board_id)
    current = Board.model_validate_json(stored)
    today = f"Today is {request.today:%A} {request.today}.\n\n"
    system = today + INSTRUCTIONS + to_ai_board(current).model_dump_json()
    messages = [
        *(message.model_dump() for message in request.history),
        {"role": "user", "content": request.question},
    ]
    try:
        answer = ai.ask(system, messages, AIAnswer)
    except ai.AIError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error

    if answer.board is None:
        return ChatResponse(reply=answer.reply, board=None)
    try:
        board = from_ai_board(answer.board, current, answer.dateChanges)
        check_change(board, current)
    except ValueError as error:
        raise HTTPException(
            status_code=502,
            detail="The AI suggested an invalid change, so the board was not changed",
        ) from error
    if not db.save_board(
        user.username, board_id, board.model_dump_json(), expected=stored
    ):
        raise HTTPException(
            status_code=409,
            detail="The board changed while the AI was working, so the AI's change was "
            "not made. Please try again.",
        )
    return ChatResponse(reply=answer.reply, board=board)
