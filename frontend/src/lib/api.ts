import { browserTimeZone } from "@/lib/dates";
import type { BoardData } from "@/lib/kanban";

export type BoardSummary = {
  id: number;
  name: string;
};

export type NamedBoard = BoardSummary & { board: BoardData };

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  /** From when the calendar was switched on. The server leaves it out if it must. */
  withCalendar?: true;
};

export type ChatReply = {
  reply: string;
  /** The board after and before the AI's change, or null if it changed nothing. */
  board: BoardData | null;
  previous: BoardData | null;
  /** Why the AI did not get the calendar, although it is switched on. */
  calendarProblem: string | null;
};

export type Size = "small" | "medium" | "large";

export type Proposal = {
  cardId: string;
  /** Null means "not this week". */
  day: string | null;
  /** Empty if the server removed it, as it was about free time. */
  reason: string;
  size: Size;
};

/** A card or Linear task that already has a day in the week. */
export type Planned = {
  id: string;
  title: string;
  isLinear: boolean;
  day: string;
  size: Size;
};

export type FreeDay = { day: string; minutes: number };

/** Why Linear or the calendar cannot be read, although it is switched on. */
export type PlanProblems = { linear: string | null; calendar: string | null };

export type WeekPlan = {
  /** Late cards first. Empty if there is nothing to plan. */
  proposals: Proposal[];
  planned: Planned[];
  days: FreeDay[];
  /** With a problem there is no plan yet. */
  problems: PlanProblems | null;
};

/** The board after a change by the AI, and before it. */
export type AIChange = { board: BoardData; previous: BoardData };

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

export type CalendarEvent = {
  /** A day as YYYY-MM-DD, on the clock of this browser. */
  day: string;
  /** Such as "14:30", "All day" or "Until 01:30". */
  time: string;
  title: string;
};

export type CalendarWeek = {
  demo: boolean;
  /** In time order. An event is there once for each day it covers. */
  events: CalendarEvent[];
  /** What is wrong, if anything. */
  problems: string[];
};

/** What the AI may see besides the cards. The server reads both itself. */
export type AISight = { linear: boolean; calendar: boolean };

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

/** Whether there is a calendar address or demo mode. */
export const getCalendarStatus = async (): Promise<{ isSetUp: boolean }> =>
  (await request("/api/calendar/status")).json();

export const getCalendarWeek = async (monday: string): Promise<CalendarWeek> => {
  const query = new URLSearchParams({ monday, timeZone: browserTimeZone() });
  return (await request(`/api/calendar?${query}`, { cache: "no-store" })).json();
};

export const getBoard = async (id: number): Promise<NamedBoard> =>
  (await request(boardPath(id))).json();

export const saveBoard = async (id: number, board: BoardData): Promise<void> => {
  await sendJson(boardPath(id), "PUT", board);
};

export const sendChat = async (
  id: number,
  question: string,
  history: ChatMessage[],
  today: string,
  sees: AISight
): Promise<ChatReply> =>
  (
    await sendJson(`${boardPath(id)}/chat`, "POST", {
      question,
      history,
      today,
      linear: sees.linear,
      calendarTimeZone: sees.calendar ? browserTimeZone() : null,
    })
  ).json();

/** Ask the AI for proposals. This changes nothing. */
export const askPlan = async (
  id: number,
  monday: string,
  today: string,
  sees: AISight
): Promise<WeekPlan> =>
  (
    await sendJson(`${boardPath(id)}/plan`, "POST", {
      monday,
      today,
      timeZone: browserTimeZone(),
      ...sees,
    })
  ).json();

/** Set the date of one card. Fails if the board is not the given one any more. */
export const acceptProposal = async (
  id: number,
  accepted: {
    monday: string;
    today: string;
    cardId: string;
    day: string;
    board: BoardData;
  }
): Promise<BoardData> =>
  (await sendJson(`${boardPath(id)}/plan/accept`, "POST", accepted)).json();

/** Go back to the previous board. Fails if the board is not the given one any more. */
export const undoChange = async (id: number, change: AIChange): Promise<void> => {
  await sendJson(`${boardPath(id)}/undo`, "POST", change);
};
