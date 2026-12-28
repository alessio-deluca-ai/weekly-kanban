import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { localDay } from "@/lib/dates";
import { KanbanBoard } from "@/components/KanbanBoard";
import type { BoardData } from "@/lib/kanban";
import { named, testBoard } from "@/test/board";

const fetchMock = vi.fn<typeof fetch>();
const onSessionExpired = vi.fn();
let chatResponses: (Response | Promise<Response>)[];
let saveResponses: Promise<Response>[];

const replyWith = (reply: string, board: BoardData | null = null) =>
  Response.json({ reply, board, previous: board && testBoard });

const requestsTo = (path: string, method: string) =>
  fetchMock.mock.calls
    .filter(([url, init]) => url === path && init?.method === method)
    .map(([, init]) => JSON.parse(init?.body as string));
const today = localDay(new Date());
const questions = () => requestsTo("/api/boards/1/chat", "POST");

beforeEach(async () => {
  chatResponses = [];
  saveResponses = [];
  onSessionExpired.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url, init) => {
    if (url === "/api/boards/1/chat") {
      const response = chatResponses.shift();
      if (!response) {
        throw new TypeError("Failed to fetch");
      }
      return response;
    }
    if (init?.method === "PUT") {
      return saveResponses.shift() ?? new Response(null, { status: 204 });
    }
    return Response.json(named(testBoard));
  });
  vi.stubGlobal("fetch", fetchMock);

  render(
    <KanbanBoard
      boardId={1}
      onLogout={() => {}}
      onSessionExpired={onSessionExpired}
    />
  );
  await userEvent.click(await screen.findByRole("button", { name: "Ask the AI" }));
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

const send = (text: string) =>
  userEvent.type(screen.getByLabelText("Message"), `${text}{Enter}`);
const deleteFirst = async () => {
  await userEvent.click(screen.getByRole("button", { name: "First" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
};
const boardSection = () => screen.getByTestId("column-col-backlog").parentElement;

it("shows the question and reply, and sends earlier messages as history", async () => {
  chatResponses = [replyWith("Three cards."), replyWith("You're welcome.")];
  await send("How many cards?");
  expect(await screen.findByText("Three cards.")).toBeInTheDocument();
  expect(screen.getByText("How many cards?")).toBeInTheDocument();
  expect(screen.getByLabelText("Message")).toHaveValue("");

  await send("Thanks");
  expect(await screen.findByText("You're welcome.")).toBeInTheDocument();
  expect(questions()).toEqual([
    { question: "How many cards?", history: [], today, linear: false, calendarTimeZone: null },
    {
      question: "Thanks",
      today,
      linear: false,
      calendarTimeZone: null,
      history: [
        { role: "user", content: "How many cards?" },
        { role: "assistant", content: "Three cards." },
      ],
    },
  ]);
});

it("shows the board the AI returned without saving it again", async () => {
  chatResponses = [
    replyWith("Done.", {
      ...testBoard,
      columns: testBoard.columns.map((column) =>
        column.id === "col-backlog"
          ? { ...column, title: "Ideas", cardIds: ["card-2"] }
          : column.id === "col-done"
            ? { ...column, cardIds: ["card-1"] }
            : column
      ),
    }),
  ];
  await send("Finish the first card");
  const done = within(screen.getByTestId("column-col-done"));
  expect(await done.findByText("First")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Ideas")).toBeInTheDocument();
  expect(requestsTo("/api/boards/1", "PUT")).toHaveLength(0);
});

it("replaces the text in an open edit form only if the AI changed that card", async () => {
  await userEvent.click(screen.getByRole("button", { name: "Second" }));
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.type(screen.getByLabelText("Title"), " draft");
  const changed = (id: string) =>
    replyWith("Done.", {
      ...testBoard,
      cards: {
        ...testBoard.cards,
        [id]: { ...testBoard.cards[id], details: `${id} from the AI` },
      },
    });
  chatResponses = [changed("card-1"), changed("card-2")];
  await send("Change the first card");
  await waitFor(() => expect(boardSection()).not.toHaveAttribute("inert"));
  expect(screen.getByLabelText("Title")).toHaveValue("Second draft");

  await send("Change the second card");
  await waitFor(() =>
    expect(screen.getByLabelText("Details")).toHaveValue("card-2 from the AI")
  );
  expect(screen.getByLabelText("Title")).toHaveValue("Second");
});

it("makes the board read-only while waiting", async () => {
  const pending = Promise.withResolvers<Response>();
  chatResponses = [pending.promise];
  await send("Hello");
  expect(screen.getByText("Thinking...")).toBeInTheDocument();
  expect(boardSection()).toHaveAttribute("inert");

  await send("Another");
  expect(questions()).toHaveLength(1);

  await act(async () => pending.resolve(replyWith("Hi.")));
  expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
  expect(boardSection()).not.toHaveAttribute("inert");
  expect(screen.getByLabelText("Message")).toHaveValue("Another");
});

it("finishes pending saves before sending the question", async () => {
  const save = Promise.withResolvers<Response>();
  saveResponses = [save.promise];
  chatResponses = [replyWith("Hi.")];
  await deleteFirst();
  await send("Hello");
  expect(boardSection()).toHaveAttribute("inert");
  expect(questions()).toHaveLength(0);

  await act(async () => save.resolve(new Response(null, { status: 204 })));
  expect(await screen.findByText("Hi.")).toBeInTheDocument();
  expect(questions()).toHaveLength(1);
});

it("does not send the question when a pending save fails", async () => {
  const save = Promise.withResolvers<Response>();
  saveResponses = [save.promise];
  await deleteFirst();
  await send("Hello");
  await act(async () => save.resolve(new Response(null, { status: 500 })));

  expect(await screen.findByText(/the question was not sent/)).toBeInTheDocument();
  expect(questions()).toHaveLength(0);
});

it("clears an old save error when the AI changes the board", async () => {
  saveResponses = [Promise.resolve(new Response(null, { status: 500 }))];
  await deleteFirst();
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");

  chatResponses = [replyWith("Done.", testBoard)];
  await send("Change the board");
  expect(await screen.findByText("Done.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("shows the server's error and keeps the question for another try", async () => {
  chatResponses = [
    Response.json({ detail: "The AI returned an empty response" }, { status: 502 }),
    replyWith("Hi."),
  ];
  await send("Hello");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The AI returned an empty response"
  );
  expect(screen.getByLabelText("Message")).toHaveValue("Hello");
  expect(boardSection()).not.toHaveAttribute("inert");

  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Hi.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(questions()[1]).toEqual({ question: "Hello", history: [], today, linear: false, calendarTimeZone: null });
});

it("shows an error when the server cannot be reached", async () => {
  await send("Hello");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not reach the server"
  );
});

it("reports an expired session", async () => {
  chatResponses = [new Response(null, { status: 401 })];
  await send("Hello");
  await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
});
