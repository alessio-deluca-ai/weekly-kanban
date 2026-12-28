import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";
import type { LinearBoardData } from "@/lib/api";

const fetchMock = vi.fn<typeof fetch>();

const board: LinearBoardData = {
  demo: false,
  columns: [
    { title: "Backlog", tasks: [] },
    {
      title: "Todo",
      tasks: [
        {
          identifier: "TST-1",
          title: "Invented task",
          url: "https://linear.app/test/issue/TST-1",
          priorityLabel: "High",
          dueDate: null,
        },
      ],
    },
  ],
};

const respond = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
const linearCalls = () =>
  fetchMock.mock.calls.filter(([url]) => url === "/api/linear");

beforeEach(() => {
  window.location.hash = "#/linear";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  respond({});
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = "";
});

it("shows the columns and cards, read-only", async () => {
  respond(board);
  render(<App />);
  const todo = await screen.findByRole("region", { name: "Todo" });
  const link = within(todo).getByRole("link", { name: /Invented task/ });
  expect(link).toHaveTextContent("TST-1");
  expect(link).toHaveTextContent("High");
  expect(link).not.toHaveTextContent("Due");
  expect(link).toHaveAttribute("href", "https://linear.app/test/issue/TST-1");
  expect(link).toHaveAttribute("target", "_blank");
  expect(
    within(screen.getByRole("region", { name: "Backlog" })).getByText("No tasks")
  ).toBeInTheDocument();
  expect(screen.getByText("Read-only")).toBeInTheDocument();

  // Refresh and log out are the only buttons, and there is nowhere to type.
  const buttons = screen.getAllByRole("button").map((b) => b.textContent || b.title);
  expect(buttons).toEqual(["Refresh", "Log out"]);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

it("keeps the old tasks when a refresh fails, and recovers", async () => {
  respond(board);
  render(<App />);
  await screen.findByText("Invented task");

  respond({ detail: "Linear is not answering. Please try again later." }, 502);
  await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Linear is not answering"
  );
  expect(screen.getByText("Invented task")).toBeInTheDocument();

  respond(board);
  await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(linearCalls()).toHaveLength(3);
});

it("shows the login page when the session has expired", async () => {
  respond({ detail: "Not signed in" }, 401);
  render(<App />);
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
});
