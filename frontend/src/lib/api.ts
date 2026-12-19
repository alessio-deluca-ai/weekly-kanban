import type { BoardData } from "@/lib/kanban";

export class UnauthorizedError extends Error {}

const request = async (path: string, init?: RequestInit) => {
  const response = await fetch(path, init);
  if (response.status === 401) {
    throw new UnauthorizedError("Not signed in");
  }
  if (!response.ok) {
    throw new Error(`${path} failed with status ${response.status}`);
  }
  return response;
};

export const getBoard = async (): Promise<BoardData> =>
  (await request("/api/board")).json();

export const saveBoard = async (board: BoardData): Promise<void> => {
  await request("/api/board", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(board),
  });
};
