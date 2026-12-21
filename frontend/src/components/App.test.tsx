import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";
import { named, testBoard } from "@/test/board";

const fetchMock = vi.fn<typeof fetch>();

const respond = (status: number) =>
  fetchMock.mockResolvedValueOnce(new Response(null, { status }));

const respondWithBoard = () =>
  fetchMock.mockResolvedValueOnce(Response.json(named(testBoard)));

const respondWithList = () =>
  fetchMock.mockResolvedValueOnce(Response.json([{ id: 1, name: "My board" }]));

const signIn = async (username: string, password: string) => {
  await userEvent.type(await screen.findByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("App", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    window.location.hash = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the board list when already signed in", async () => {
    respond(200);
    respondWithList();
    render(<App />);
    expect(await screen.findByRole("link", { name: "My board" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("follows the address between the list and a board", async () => {
    window.location.hash = "#/boards/1";
    respond(200);
    respondWithBoard();
    render(<App />);
    expect(await screen.findAllByTestId(/^column-/)).toHaveLength(5);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/boards/1");

    respondWithList();
    await act(async () => {
      window.location.hash = "";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(await screen.findByRole("link", { name: "My board" })).toBeInTheDocument();
  });

  it("submits the credentials and switches to the board list", async () => {
    respond(401);
    render(<App />);
    respond(200);
    respondWithList();
    await signIn("user", "password");

    expect(await screen.findByRole("link", { name: "My board" })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/login");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      username: "user",
      password: "password",
    });
  });

  it("shows an error for bad credentials", async () => {
    respond(401);
    render(<App />);
    respond(401);
    await signIn("user", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password."
    );
    expect(screen.queryAllByTestId(/^column-/)).toHaveLength(0);
  });

  it("shows an error when the server cannot be reached", async () => {
    respond(401);
    render(<App />);
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await signIn("user", "password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server."
    );
  });

  it("returns to the login form after logging out", async () => {
    respond(200);
    respondWithList();
    render(<App />);
    const logout = await screen.findByRole("button", { name: "Log out" });
    respond(204);
    await userEvent.click(logout);

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2][0]).toBe("/api/logout");
  });

  it("returns to the login form when the session has expired", async () => {
    respond(200);
    respond(401);
    render(<App />);
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  });
});
