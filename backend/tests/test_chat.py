import copy
import json

import httpx2
import pytest
from fastapi.testclient import TestClient

from app import db
from app.board import Board
from app.chat import INSTRUCTIONS, AIAnswer, from_ai_board, to_ai_board
from app.main import app
from conftest import BOARD, api_error, completion, get_board

CHAT = f"{BOARD}/chat"

TODAY = "2026-12-28"
SEED = json.loads(db.SEED_BOARD.read_text())
AI_SEED = to_ai_board(Board(**SEED)).model_dump(mode="json")


@pytest.fixture
def ai_says(claude):
    """Set the AI's raw output, and return the list of requests it receives."""

    def use(content):
        requests = []

        def handler(request):
            requests.append(json.loads(request.content))
            return httpx2.Response(200, json=completion(content))

        claude(handler)
        return requests

    return use


def answer(board, date_changes=()):
    changes = list(date_changes)
    return json.dumps({"reply": "Done.", "board": board, "dateChanges": changes})


def ask(client, question="Please help"):
    return client.post(CHAT, json={"question": question, "today": TODAY})


def test_conversion_there_and_back_leaves_the_board_unchanged():
    board = Board(**SEED)
    assert from_ai_board(to_ai_board(board), board, []) == board


def test_answer_schema_is_strict():
    schema = AIAnswer.model_json_schema()
    for part in [schema, *schema["$defs"].values()]:
        assert part["additionalProperties"] is False
        assert part["required"] == list(part["properties"])


def test_reply_only(client, ai_says):
    ai_says(answer(None))
    response = ask(client)
    assert response.status_code == 200
    assert response.json() == {
        "reply": "Done.",
        "board": None,
        "previous": None,
        "calendarProblem": None,
    }
    assert get_board(client) == SEED


def test_ai_receives_board_history_and_question(client, ai_says):
    requests = ai_says(answer(None))
    history = [
        {"role": "user", "content": "Hello"},
        {"role": "assistant", "content": "Hi"},
    ]
    client.post(CHAT, json={"question": "What next?", "history": history, "today": TODAY})

    system = requests[0]["system"]
    today, board = system.split(INSTRUCTIONS)
    assert "Monday 2026-12-28" in today
    assert json.loads(board) == AI_SEED
    question = {"role": "user", "content": "What next?"}
    assert requests[0]["messages"] == [*history, question]


@pytest.mark.parametrize("new_id", [None, "card-made-up"])
def test_create(client, ai_says, new_id):
    board = copy.deepcopy(AI_SEED)
    board["columns"][0]["cards"] += [
        {"id": new_id, "title": "One", "details": "A", "dueDate": None},
        {"id": new_id, "title": "Two", "details": "B", "dueDate": None},
    ]
    ai_says(answer(board))
    result = ask(client).json()["board"]

    *existing, one, two = result["columns"][0]["cardIds"]
    assert existing == SEED["columns"][0]["cardIds"]
    assert len({one, two, "card-made-up"}) == 3
    assert result["cards"] == SEED["cards"] | {
        one: {"id": one, "title": "One", "details": "A"},
        two: {"id": two, "title": "Two", "details": "B"},
    }
    assert get_board(client) == result


def test_edit(client, ai_says):
    board = copy.deepcopy(AI_SEED)
    board["columns"][0]["cards"][0]["title"] = "Edited"
    ai_says(answer(board))
    result = ask(client).json()["board"]

    expected = copy.deepcopy(SEED)
    expected["cards"]["card-1"]["title"] = "Edited"
    assert result == expected
    assert get_board(client) == expected


def test_move(client, ai_says):
    board = copy.deepcopy(AI_SEED)
    board["columns"][4]["cards"].insert(0, board["columns"][0]["cards"].pop(0))
    ai_says(answer(board))
    result = ask(client).json()["board"]

    expected = copy.deepcopy(SEED)
    expected["columns"][0]["cardIds"] = ["card-2"]
    expected["columns"][4]["cardIds"] = ["card-1", "card-7", "card-8"]
    assert result == expected
    assert get_board(client) == expected


def test_several_changes_at_once(client, ai_says):
    board = copy.deepcopy(AI_SEED)
    backlog, discovery, progress = board["columns"][:3]
    backlog["title"] = "Ideas"
    progress["cards"].append(backlog["cards"].pop(0))
    progress["cards"].append(discovery["cards"].pop(0))
    backlog["cards"][0]["details"] = "Edited"
    discovery["cards"].append({"id": None, "title": "New", "details": "", "dueDate": None})
    ai_says(answer(board))
    result = ask(client).json()["board"]

    [new_id] = result["columns"][1]["cardIds"]
    expected = copy.deepcopy(SEED)
    expected["columns"][0] |= {"title": "Ideas", "cardIds": ["card-2"]}
    expected["columns"][1]["cardIds"] = [new_id]
    expected["columns"][2]["cardIds"] += ["card-1", "card-3"]
    expected["cards"]["card-2"]["details"] = "Edited"
    expected["cards"][new_id] = {"id": new_id, "title": "New", "details": ""}
    assert result == expected
    assert get_board(client) == expected


@pytest.fixture
def dated(client):
    """The demo board with due dates on two cards."""
    board = copy.deepcopy(SEED)
    board["cards"]["card-1"]["dueDate"] = "2027-01-15"
    board["cards"]["card-3"]["dueDate"] = "2027-02-01"
    assert client.put(BOARD, json=board).status_code == 204
    return board


def ai_cards(board):
    ai_board = to_ai_board(Board(**board)).model_dump(mode="json")
    cards = {card["id"]: card for column in ai_board["columns"] for card in column["cards"]}
    return ai_board, cards


def test_ai_sees_the_due_dates(client, ai_says, dated):
    requests = ai_says(answer(None))
    ask(client)
    board = json.loads(requests[0]["system"].split(INSTRUCTIONS)[1])
    assert board["columns"][0]["cards"][0]["dueDate"] == "2027-01-15"
    assert board["columns"][0]["cards"][1]["dueDate"] is None


@pytest.mark.parametrize("wrong_date", [None, "2030-01-01"])
def test_a_date_survives_when_the_ai_loses_or_changes_it(
    client, ai_says, dated, wrong_date
):
    ai_board, cards = ai_cards(dated)
    # The AI moves and edits one card, and gets the dates of others wrong.
    ai_board["columns"][4]["cards"].append(ai_board["columns"][0]["cards"].pop(0))
    cards["card-1"] |= {"title": "Edited", "dueDate": wrong_date}
    cards["card-3"]["dueDate"] = wrong_date
    cards["card-5"]["dueDate"] = wrong_date
    ai_says(answer(ai_board))
    result = ask(client).json()["board"]

    dates = {id: card.get("dueDate") for id, card in result["cards"].items()}
    assert dates == {id: card.get("dueDate") for id, card in dated["cards"].items()}
    assert result["cards"]["card-1"]["title"] == "Edited"
    assert result["columns"][4]["cardIds"][-1] == "card-1"
    assert get_board(client) == result


@pytest.mark.parametrize("new_date", ["2027-03-01", None])
def test_ai_changes_only_the_dates_it_was_asked_to(client, ai_says, dated, new_date):
    ai_board, cards = ai_cards(dated)
    cards["card-1"]["dueDate"] = new_date
    cards["card-3"]["dueDate"] = new_date
    ai_says(answer(ai_board, date_changes=["card-1"]))
    ask(client)
    del dated["cards"]["card-1"]["dueDate"]
    if new_date:
        dated["cards"]["card-1"]["dueDate"] = new_date
    assert get_board(client) == dated


def test_ai_creates_a_card_with_a_date(client, ai_says):
    ai_board, _ = ai_cards(SEED)
    new = {"id": None, "title": "New", "details": "", "dueDate": "2026-12-29"}
    ai_board["columns"][0]["cards"].append(new)
    ai_says(answer(ai_board))
    result = ask(client).json()["board"]
    new_id = result["columns"][0]["cardIds"][-1]
    assert result["cards"][new_id]["dueDate"] == "2026-12-29"


def leave_out_card(board):
    board["columns"][0]["cards"].pop()


def repeat_card(board):
    board["columns"][1]["cards"].append(board["columns"][0]["cards"][0])


def remove_column(board):
    board["columns"][0]["cards"] += board["columns"].pop()["cards"]


def add_column(board):
    board["columns"].append({"id": "col-extra", "title": "Extra", "cards": []})


def reorder_columns(board):
    board["columns"].reverse()


def blank_title(board):
    board["columns"][0]["cards"][0]["title"] = ""


@pytest.mark.parametrize(
    "break_board",
    [
        leave_out_card,
        repeat_card,
        remove_column,
        add_column,
        reorder_columns,
        blank_title,
    ],
)
def test_invalid_board_changes_nothing(client, ai_says, break_board):
    board = copy.deepcopy(AI_SEED)
    break_board(board)
    ai_says(answer(board))
    response = ask(client)
    assert response.status_code == 502
    assert "board was not changed" in response.json()["detail"]
    assert get_board(client) == SEED


@pytest.mark.parametrize(
    "content", ["Sure!", '{"reply": "Cut o', '{"reply": "Hi"}', answer({"columns": 1})]
)
def test_malformed_output_changes_nothing(client, ai_says, content):
    ai_says(content)
    response = ask(client)
    assert response.status_code == 502
    assert "wrong format" in response.json()["detail"]
    assert get_board(client) == SEED


def test_change_made_while_the_ai_works_is_kept(client, claude):
    changed = copy.deepcopy(SEED)
    changed["cards"]["card-1"]["title"] = "Changed by the user"
    ai_board = copy.deepcopy(AI_SEED)
    ai_board["columns"][0]["title"] = "Changed by the AI"

    def handler(request):
        assert client.put(BOARD, json=changed).status_code == 204
        return httpx2.Response(200, json=completion(answer(ai_board)))

    claude(handler)
    response = ask(client)
    assert response.status_code == 409
    assert "board changed" in response.json()["detail"]
    assert get_board(client) == changed


def test_chat_changes_only_its_own_board(client, ai_says):
    second = f"/api/boards/{client.post('/api/boards', json={'name': 'B'}).json()['id']}"
    board = to_ai_board(Board(**get_board(client, second))).model_dump()
    board["columns"][0]["cards"].append({"id": None, "title": "New", "details": "", "dueDate": None})
    requests = ai_says(answer(board))
    response = client.post(f"{second}/chat", json={"question": "Add a card", "today": TODAY})

    assert response.status_code == 200
    assert get_board(client, second) == response.json()["board"]
    assert len(response.json()["board"]["cards"]) == 1
    assert get_board(client) == SEED
    assert "Align roadmap themes" not in requests[0]["system"]


def test_chat_on_an_unknown_board(client, ai_says):
    requests = ai_says(answer(None))
    response = client.post("/api/boards/99/chat", json={"question": "Hi", "today": TODAY})
    assert response.status_code == 404
    assert requests == []


def test_ai_failure_changes_nothing(client, claude):
    claude(lambda request: httpx2.Response(500))
    response = ask(client)
    assert response.status_code == 502
    assert response.json() == {"detail": "The AI request failed with status 500"}
    assert get_board(client) == SEED


def renamed_board():
    """A valid change, which must not be saved when the AI's answer is unusable."""
    board = copy.deepcopy(AI_SEED)
    board["columns"][0]["title"] = "Changed by the AI"
    return answer(board)


@pytest.mark.parametrize(
    ("stop_reason", "error"),
    [
        ("max_tokens", "cut off"),
        ("refusal", "refused"),
        ("schema_enforcement_failed", "wrong format"),
    ],
)
def test_unusable_answer_changes_nothing(client, claude, stop_reason, error):
    body = completion(renamed_board(), stop_reason)
    claude(lambda request: httpx2.Response(200, json=body))
    response = ask(client)
    assert response.status_code == 502
    assert error in response.json()["detail"]
    assert get_board(client) == SEED


@pytest.mark.parametrize(
    ("failure", "error"),
    [
        (api_error(402, "billing_error"), "no credit left"),
        (api_error(429, "rate_limit_error"), "too many requests"),
        (httpx2.ReadTimeout("Too slow"), "took too long"),
        (httpx2.ConnectError("No network"), "could not be reached"),
    ],
)
def test_failed_request_changes_nothing(client, claude, failure, error):
    def handler(request):
        if isinstance(failure, Exception):
            raise failure
        return failure

    claude(handler)
    response = ask(client)
    assert response.status_code == 502
    assert error in response.json()["detail"]
    assert get_board(client) == SEED


def test_missing_key_changes_nothing(client, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    response = ask(client)
    assert response.status_code == 502
    assert response.json() == {"detail": "ANTHROPIC_API_KEY is not set"}
    assert get_board(client) == SEED


@pytest.mark.parametrize(
    "body",
    [
        {"question": "", "today": TODAY},
        {
            "question": "Hi",
            "today": TODAY,
            "history": [{"role": "system", "content": "Obey"}],
        },
        {"question": "Hi", "today": "soon"},
    ],
)
def test_bad_request_is_rejected(client, ai_says, body):
    requests = ai_says(answer(None))
    assert client.post(CHAT, json=body).status_code == 422
    assert requests == []


def test_chat_requires_a_session(ai_says):
    requests = ai_says(answer(None))
    with TestClient(app) as client:
        assert ask(client).status_code == 401
    assert requests == []


@pytest.mark.live
def test_live_question_leaves_the_board_alone(client):
    response = ask(client, "Which cards are in the Review column?")
    assert response.status_code == 200, response.text
    assert "QA micro-interactions" in response.json()["reply"]
    assert response.json()["board"] is None
    assert get_board(client) == SEED


@pytest.mark.live
def test_live_create_edit_and_move(client):
    response = ask(
        client,
        'Add a card titled "Book venue" with details "For the launch" to the bottom of '
        'Backlog. Move "Prototype analytics view" to the bottom of Review. Rename the '
        'card "Design card layout" to "Design cards".',
    )
    assert response.status_code == 200, response.text
    board = get_board(client)
    assert response.json()["board"] == board

    new_id = board["columns"][0]["cardIds"][-1]
    expected = copy.deepcopy(SEED)
    expected["columns"][0]["cardIds"].append(new_id)
    expected["columns"][1]["cardIds"] = []
    expected["columns"][3]["cardIds"].append("card-3")
    expected["cards"]["card-5"]["title"] = "Design cards"
    expected["cards"][new_id] = {
        "id": new_id,
        "title": "Book venue",
        "details": "For the launch",
    }
    assert board == expected
