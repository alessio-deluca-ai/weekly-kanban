import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardList } from "@/components/BoardList";
import type { BoardSummary } from "@/lib/api";

const fetchMock = vi.fn<typeof fetch>();
const onSessionExpired = vi.fn();
let stored: BoardSummary[];

const respondOnce = (status: number, detail?: string) =>
  fetchMock.mockResolvedValueOnce(
    detail ? Response.json({ detail }, { status }) : new Response(null, { status })
  );
const calls = (method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method);

beforeEach(() => {
  window.location.hash = "";
  stored = [
    { id: 1, name: "Home" },
    { id: 2, name: "Work" },
  ];
  onSessionExpired.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url, init) => {
    if (init?.method === "POST") {
      const board = { id: 3, ...JSON.parse(init.body as string) };
      stored = [...stored, board];
      return Response.json(board, { status: 201 });
    }
    if (init?.method === "PATCH") {
      stored = stored.map((board) =>
        url === `/api/boards/${board.id}`
          ? { ...board, ...JSON.parse(init.body as string) }
          : board
      );
      return new Response(null, { status: 204 });
    }
    if (init?.method === "DELETE") {
      stored = stored.filter((board) => url !== `/api/boards/${board.id}`);
      return new Response(null, { status: 204 });
    }
    return Response.json(stored);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderList = () =>
  render(<BoardList onLogout={() => {}} onSessionExpired={onSessionExpired} />);
const click = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

it("lists the boards with a link to each", async () => {
  renderList();
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  expect(await screen.findByRole("link", { name: "Home" })).toHaveAttribute(
    "href",
    "#/boards/1"
  );
  expect(screen.getByRole("link", { name: "Work" })).toHaveAttribute(
    "href",
    "#/boards/2"
  );
});

it("lists Linear as read-only, without rename or delete", async () => {
  renderList();
  expect(await screen.findByRole("link", { name: "Linear" })).toHaveAttribute(
    "href",
    "#/linear"
  );
  expect(screen.getByText("Read-only")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Linear/ })).not.toBeInTheDocument();
});

it("says when there are no boards", async () => {
  stored = [];
  renderList();
  expect(await screen.findByText(/You have no boards/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Linear" })).toBeInTheDocument();
});

it("creates a board and opens it", async () => {
  renderList();
  await screen.findByRole("link", { name: "Home" });
  expect(screen.getByRole("button", { name: "Create board" })).toBeDisabled();
  await userEvent.type(screen.getByLabelText("New board name"), " Garden {Enter}");

  await waitFor(() => expect(window.location.hash).toBe("#/boards/3"));
  expect(calls("POST").map(([url, init]) => [url, init?.body])).toEqual([
    ["/api/boards", JSON.stringify({ name: "Garden" })],
  ]);
});

it("renames a board", async () => {
  renderList();
  await screen.findByRole("link", { name: "Work" });
  await click("Rename Work");
  const input = screen.getByLabelText("Board name");
  expect(input).toHaveValue("Work");
  await userEvent.clear(input);
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  await userEvent.type(input, " Office {Enter}");

  expect(await screen.findByRole("link", { name: "Office" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
  expect(calls("PATCH").map(([url, init]) => [url, init?.body])).toEqual([
    ["/api/boards/2", JSON.stringify({ name: "Office" })],
  ]);
});

it("cancels a rename without saving", async () => {
  renderList();
  await screen.findByRole("link", { name: "Work" });
  await click("Rename Work");
  await userEvent.type(screen.getByLabelText("Board name"), "!");
  await click("Cancel");
  expect(screen.getByRole("link", { name: "Work" })).toBeInTheDocument();
  expect(calls("PATCH")).toHaveLength(0);
});

it("deletes a board only after confirming", async () => {
  renderList();
  await screen.findByRole("link", { name: "Work" });
  await click("Delete Work");
  expect(screen.getByText(/cannot be undone/)).toBeInTheDocument();
  await click("Cancel");
  expect(screen.getByRole("link", { name: "Work" })).toBeInTheDocument();
  expect(calls("DELETE")).toHaveLength(0);

  await click("Delete Work");
  await click("Delete board");
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Work" })).not.toBeInTheDocument()
  );
  expect(calls("DELETE").map(([url]) => url)).toEqual(["/api/boards/2"]);
  expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
});

it("shows an error and refreshes when the board is already gone", async () => {
  renderList();
  await screen.findByRole("link", { name: "Work" });
  await click("Delete Work");
  stored = [{ id: 1, name: "Home" }];
  respondOnce(404, "Board not found");
  await click("Delete board");
  expect(await screen.findByRole("alert")).toHaveTextContent("Board not found");
  expect(screen.queryByRole("link", { name: "Work" })).not.toBeInTheDocument();
});

it("shows an error when loading fails, and can try again", async () => {
  respondOnce(500);
  renderList();
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  await click("Try again");
  expect(await screen.findByRole("link", { name: "Home" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("reports an expired session", async () => {
  respondOnce(401);
  renderList();
  await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
});
