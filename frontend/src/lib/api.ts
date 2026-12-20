import type { BoardData } from "@/lib/kanban";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatReply = {
  reply: string;
  board: BoardData | null;
};

export class UnauthorizedError extends Error {}

/** A request the server answered with an error. The message can be shown to the user. */
export class ApiError extends Error {}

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

export const getBoard = async (): Promise<BoardData> =>
  (await request("/api/board")).json();

export const saveBoard = async (board: BoardData): Promise<void> => {
  await sendJson("/api/board", "PUT", board);
};

export const sendChat = async (
  question: string,
  history: ChatMessage[]
): Promise<ChatReply> =>
  (await sendJson("/api/chat", "POST", { question, history })).json();
