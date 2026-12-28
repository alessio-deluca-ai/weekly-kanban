import type { ComponentProps } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DndContext, DragEndEvent } from "@dnd-kit/core";
import { KanbanBoard } from "@/components/KanbanBoard";
import type { BoardData } from "@/lib/kanban";
import { named, testBoard } from "@/test/board";

// jsdom has no layout to drag across, so tests call the drag handler directly.
let dragEnd: ComponentProps<typeof DndContext>["onDragEnd"];
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  return {
    ...actual,
    DndContext: (props: ComponentProps<typeof DndContext>) => {
      dragEnd = props.onDragEnd;
      return <actual.DndContext {...props} />;
    },
  };
});

const fetchMock = vi.fn<typeof fetch>();
const onSessionExpired = vi.fn();
let stored: BoardData;
let saves: BoardData[];

const respondOnce = (status: number) =>
  fetchMock.mockResolvedValueOnce(new Response(null, { status }));

beforeEach(() => {
  stored = testBoard;
  saves = [];
  onSessionExpired.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (_url, init) => {
    if (init?.method === "PUT") {
      stored = JSON.parse(init.body as string);
      saves.push(stored);
      return new Response(null, { status: 204 });
    }
    return Response.json(named(stored));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderBoard = () =>
  render(
    <KanbanBoard
      boardId={1}
      onLogout={() => {}}
      onSessionExpired={onSessionExpired}
    />
  );

const renderLoadedBoard = async () => {
  renderBoard();
  await screen.findByTestId("column-col-backlog");
};

const column = (id: string) => within(screen.getByTestId(`column-${id}`));
const click = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));
const editCard = async (title: string) => {
  await click(title);
  await click("Edit");
};
const deleteCard = async (title: string) => {
  await click(title);
  await click("Delete");
};

describe("loading", () => {
  it("shows a loading state, then the board", async () => {
    renderBoard();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
    expect(column("col-backlog").getByText("First")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "My board" })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/boards/1");
    expect(saves).toHaveLength(0);
  });

  it("shows an error and can try again", async () => {
    respondOnce(500);
    renderBoard();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
    expect(screen.getByRole("link", { name: "All boards" })).toBeInTheDocument();
    await click("Try again");
    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
  });

  it("reports an expired session", async () => {
    respondOnce(401);
    renderBoard();
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });
});

describe("changes", () => {
  it("saves a rename once, on Enter", async () => {
    await renderLoadedBoard();
    const input = column("col-backlog").getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "Ideas");
    expect(saves).toHaveLength(0);
    await userEvent.keyboard("{Enter}");
    expect(saves).toHaveLength(1);
    expect(saves[0].columns[0].title).toBe("Ideas");
    expect(column("col-backlog").getByLabelText("Column title")).toHaveValue("Ideas");
  });

  it("saves a rename on blur", async () => {
    await renderLoadedBoard();
    await userEvent.type(column("col-backlog").getByLabelText("Column title"), "!");
    await userEvent.tab();
    expect(saves.map((board) => board.columns[0].title)).toEqual(["Backlog!"]);
  });

  it("restores the old title when the new one is blank", async () => {
    await renderLoadedBoard();
    const input = column("col-backlog").getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.tab();
    expect(input).toHaveValue("Backlog");
    expect(saves).toHaveLength(0);
  });

  it("adds a card", async () => {
    await renderLoadedBoard();
    const done = column("col-done");
    await userEvent.click(done.getByRole("button", { name: /add a card/i }));
    await userEvent.type(done.getByPlaceholderText("Card title"), "New card");
    await userEvent.type(done.getByPlaceholderText("Details"), "Notes");
    await userEvent.click(done.getByRole("button", { name: "Add card" }));

    expect(done.getByText("New card")).toBeInTheDocument();
    const [id] = saves[0].columns[4].cardIds;
    expect(saves[0].cards[id]).toEqual({ id, title: "New card", details: "Notes" });
  });

  it("shows and saves nothing for empty details", async () => {
    await renderLoadedBoard();
    const done = column("col-done");
    await userEvent.click(done.getByRole("button", { name: /add a card/i }));
    await userEvent.type(done.getByPlaceholderText("Card title"), "New card");
    await userEvent.click(done.getByRole("button", { name: "Add card" }));

    expect(done.getByText("New card")).toBeInTheDocument();
    expect(done.queryByText(/no details/i)).not.toBeInTheDocument();
    const [id] = saves[0].columns[4].cardIds;
    expect(saves[0].cards[id].details).toBe("");
    await editCard("New card");
    expect(screen.getByLabelText("Details")).toHaveValue("");
  });

  it("removes only the chosen card", async () => {
    await renderLoadedBoard();
    await deleteCard("First");
    expect(screen.queryByTestId("card-card-1")).not.toBeInTheDocument();
    expect(saves[0].columns[0].cardIds).toEqual(["card-2"]);
    expect(Object.keys(saves[0].cards)).toEqual(["card-2", "card-3"]);
  });

  it("edits a card", async () => {
    await renderLoadedBoard();
    await editCard("First");
    const title = screen.getByLabelText("Title");
    const details = screen.getByLabelText("Details");
    expect(title).toHaveValue("First");
    expect(details).toHaveValue("First details");
    await userEvent.clear(title);
    await userEvent.type(title, "Changed");
    await userEvent.clear(details);
    await userEvent.type(details, "New details");
    await click("Save");

    expect(column("col-backlog").getByText("Changed")).toBeInTheDocument();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    expect(saves).toEqual([
      {
        ...testBoard,
        cards: {
          ...testBoard.cards,
          "card-1": { id: "card-1", title: "Changed", details: "New details" },
        },
      },
    ]);
  });

  it("cancels an edit without saving", async () => {
    await renderLoadedBoard();
    await editCard("First");
    await userEvent.type(screen.getByLabelText("Title"), " changed");
    await click("Cancel");
    expect(column("col-backlog").getByText("First")).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });

  it("moves a card to the end of the column chosen in the menu", async () => {
    await renderLoadedBoard();
    await click("Third");
    await userEvent.selectOptions(screen.getByLabelText("Column"), "Backlog");
    expect(saves[0].columns[0].cardIds).toEqual(["card-1", "card-2", "card-3"]);
    expect(saves[0].cards).toEqual(testBoard.cards);
    expect(screen.getByLabelText("Column")).toHaveValue("col-backlog");
  });

  it("changes only the date in the panel, and removes it only on request", async () => {
    await renderLoadedBoard();
    await click("First");
    const date = screen.getByLabelText("Date");
    // A year that is still being typed.
    fireEvent.change(date, { target: { value: "0202-01-15" } });
    expect(saves).toHaveLength(0);
    fireEvent.change(date, { target: { value: "2027-01-15" } });
    expect(saves[0].cards["card-1"]).toEqual({
      ...testBoard.cards["card-1"],
      dueDate: "2027-01-15",
    });
    fireEvent.change(date, { target: { value: "" } });
    expect(saves).toHaveLength(1);
    await click("Remove date");
    await waitFor(() => expect(stored.cards).toEqual(testBoard.cards));
  });

  it("moves a card", async () => {
    await renderLoadedBoard();
    const drop = (active: string, over: string) =>
      act(async () =>
        dragEnd?.({
          active: { id: active },
          over: { id: over },
          collisions: [{ id: over }],
        } as DragEndEvent)
      );
    await drop("card-1", "col-done");
    expect(column("col-done").getByText("First")).toBeInTheDocument();
    expect(saves[0].columns[0].cardIds).toEqual(["card-2"]);
    expect(saves[0].columns[4].cardIds).toEqual(["card-1"]);
  });
});

describe("saving", () => {
  it("sends one save at a time and finishes with the latest board", async () => {
    await renderLoadedBoard();
    const firstSave = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(firstSave.promise);
    const puts = () =>
      fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT").length;

    await deleteCard("First");
    await deleteCard("Second");
    await deleteCard("Third");
    expect(puts()).toBe(1);

    await act(async () => firstSave.resolve(new Response(null, { status: 204 })));
    await waitFor(() => expect(stored.cards).toEqual({}));
    expect(puts()).toBe(2);
  });

  it("shows an error and reloads the board when a save fails", async () => {
    await renderLoadedBoard();
    respondOnce(500);
    await deleteCard("First");

    expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");
    expect(screen.getByTestId("card-card-1")).toBeInTheDocument();

    await deleteCard("First");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(saves).toHaveLength(1);
  });

  it("reports a session that expires before a save", async () => {
    await renderLoadedBoard();
    respondOnce(401);
    respondOnce(401);
    await deleteCard("First");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });
});
