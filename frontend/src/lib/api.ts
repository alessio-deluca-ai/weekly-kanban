import type { BoardData } from "@/lib/kanban";

export type BoardSummary = {
  id: number;
  name: string;
};

export type NamedBoard = BoardSummary & { board: BoardData };

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatReply = {
  reply: string;
  board: BoardData | null;
};

export type LinearTask = {
  identifier: string;
  title: string;
  url: string;
  priorityLabel: string;
  /** A day as YYYY-MM-DD, without a time zone. */
  dueDate: string | null;
  state: { name: string; type: string };
};

export type LinearTasks = {
  demo: boolean;
  tasks: LinearTask[];
};

export class UnauthorizedError extends Error {}

/** A request the server answered with an error. The message can be shown to the user. */
export class ApiError extends Error {}

/** The message to show the user when a request fails. */
export const errorMessage = (cause: unknown) =>
  cause instanceof ApiError
    ? cause.message
    : "Could not reach the server. Please try again.";

const request = async (path: string, init?: RequestInit) => {
  const response = await fetch(path, init);
  if (response.status === 401) {
    throw new UnauthorizedError("Not signed in");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(
      typeof body?.detail === "string"
        ? body.detail
        : "Something went wrong. Please try again."
    );
  }
  return response;
};

const sendJson = (path: string, method: string, body: unknown) =>
  request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const boardPath = (id: number) => `/api/boards/${id}`;

export const getBoards = async (): Promise<BoardSummary[]> =>
  (await request("/api/boards")).json();

export const createBoard = async (name: string): Promise<BoardSummary> =>
  (await sendJson("/api/boards", "POST", { name })).json();

export const renameBoard = async (id: number, name: string): Promise<void> => {
  await sendJson(boardPath(id), "PATCH", { name });
};

export const deleteBoard = async (id: number): Promise<void> => {
  await request(boardPath(id), { method: "DELETE" });
};

/** Whether there is a Linear key or demo mode. */
export const getLinearStatus = async (): Promise<{ isSetUp: boolean }> =>
  (await request("/api/linear/status")).json();

export const getLinearTasks = async (): Promise<LinearTasks> =>
  (await request("/api/linear", { cache: "no-store" })).json();

export const getBoard = async (id: number): Promise<NamedBoard> =>
  (await request(boardPath(id))).json();

export const saveBoard = async (id: number, board: BoardData): Promise<void> => {
  await sendJson(boardPath(id), "PUT", board);
};

export const sendChat = async (
  id: number,
  question: string,
  history: ChatMessage[],
  today: string
): Promise<ChatReply> =>
  (await sendJson(`${boardPath(id)}/chat`, "POST", { question, history, today })).json();
