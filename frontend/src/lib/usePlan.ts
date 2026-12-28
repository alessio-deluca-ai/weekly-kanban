import { useState } from "react";
import {
  acceptProposal,
  askPlan,
  errorMessage,
  UnauthorizedError,
  type AIChange,
  type AISight,
  type PlanProblems,
  type Size,
  type WeekPlan,
} from "@/lib/api";
import type { BoardData } from "@/lib/kanban";
import { findRoom, planWeek, type Choice } from "@/lib/plan";

type Without = "off" | "unreadable" | null;

type Step =
  | { name: "closed" }
  | { name: "asking" }
  | { name: "message"; text: string; isError: boolean }
  /** Something is on but cannot be read: go on without it, or stop. */
  | { name: "problems"; problems: PlanProblems; monday: string; sees: AISight }
  | {
      name: "list";
      plan: WeekPlan;
      monday: string;
      /** What the plan was made without, and why. */
      without: { linear: Without; calendar: Without };
      /** The board when the list was opened, for Undo. */
      start: BoardData;
    };

type PlanBoard = {
  board: BoardData | null;
  today: string;
  /** Saves what is still unsaved, and resolves to whether that worked. */
  finishSaving: () => Promise<boolean>;
  /** Shows the board after an accepted date. */
  onAccepted: (change: AIChange) => void;
  reload: () => Promise<boolean>;
  onSessionExpired: () => void;
};

/** What the user changed in a row: the sizes of all cards, and days and refusals. */
type Changes = Record<string, { day?: string | null; size?: Size; isRefused?: boolean }>;

const SAVE_FAILED =
  "Your last change could not be saved, so the AI was not asked. Please try again.";
export const NOTHING_TO_PLAN =
  "Nothing to plan: no card is late or without a date. The AI was not asked.";

/** Proposals by the AI for one week. Only accept() changes the board. */
export const usePlan = (
  boardId: number,
  { board, today, finishSaving, onAccepted, reload, onSessionExpired }: PlanBoard
) => {
  const [step, setStep] = useState<Step>({ name: "closed" });
  const [changes, setChanges] = useState<Changes>({});
  const [accepted, setAccepted] = useState<Record<string, string>>({});
  const [isAccepting, setIsAccepting] = useState(false);

  const close = () => setStep({ name: "closed" });

  const fail = (cause: unknown) => {
    if (cause instanceof UnauthorizedError) {
      onSessionExpired();
    } else {
      setStep({ name: "message", text: errorMessage(cause), isError: true });
    }
  };

  const ask = async (
    monday: string,
    sees: AISight,
    unreadable: PlanProblems = { linear: null, calendar: null }
  ) => {
    if (!board) {
      return;
    }
    setStep({ name: "asking" });
    setChanges({});
    setAccepted({});
    try {
      if (!(await finishSaving())) {
        setStep({ name: "message", text: SAVE_FAILED, isError: true });
        return;
      }
      const plan = await askPlan(boardId, monday, today, sees);
      const why = (source: keyof AISight): Without =>
        unreadable[source] ? "unreadable" : sees[source] ? null : "off";
      if (plan.problems) {
        // A source can also fail after the user chose to go on without the other.
        const problems = {
          linear: plan.problems.linear ?? unreadable.linear,
          calendar: plan.problems.calendar ?? unreadable.calendar,
        };
        setStep({ name: "problems", problems, monday, sees });
      } else if (plan.proposals.length === 0) {
        setStep({ name: "message", text: NOTHING_TO_PLAN, isError: false });
      } else {
        const without = { linear: why("linear"), calendar: why("calendar") };
        setStep({ name: "list", plan, monday, without, start: board });
      }
    } catch (cause) {
      fail(cause);
    }
  };

  const goOnWithout = () => {
    if (step.name === "problems") {
      const { problems, monday, sees } = step;
      const rest = {
        linear: sees.linear && !problems.linear,
        calendar: sees.calendar && !problems.calendar,
      };
      void ask(monday, rest, problems);
    }
  };

  const change = (id: string, fields: Changes[string]) =>
    setChanges((current) => ({ ...current, [id]: { ...current[id], ...fields } }));

  const list =
    step.name === "list" && board
      ? (() => {
          const planned = step.plan.planned.map((item) => ({
            ...item,
            size: changes[item.id]?.size ?? item.size,
          }));
          const choices = step.plan.proposals.map(({ cardId, day, size }): Choice => {
            const { day: chosen, size: newSize, isRefused } = changes[cardId] ?? {};
            // After Undo the board has the old date again, and the row is open again.
            const isAccepted =
              accepted[cardId] !== undefined &&
              board.cards[cardId]?.dueDate === accepted[cardId];
            return {
              id: cardId,
              day: chosen === undefined ? day : chosen,
              size: newSize ?? size,
              state: isAccepted ? "accepted" : isRefused ? "refused" : "open",
            };
          });
          const { days, proposals } = step.plan;
          const { without } = step;
          const sums = planWeek(days, planned, choices);
          // Midnight can pass while the list is open.
          const left = days.map(({ day }) => day).filter((day) => day >= today);
          /** The first day with room for a proposal, or null if there is none. */
          const roomFor = (choice: Choice) => findRoom(left, sums.loads, choice);
          return { days, proposals, planned, choices, without, roomFor, ...sums };
        })()
      : null;

  const accept = async (cardId: string, day: string) => {
    if (step.name !== "list" || !board) {
      return;
    }
    setIsAccepting(true);
    try {
      const { monday, start } = step;
      const next = await acceptProposal(boardId, { monday, today, cardId, day, board });
      setAccepted((current) => ({ ...current, [cardId]: day }));
      onAccepted({ board: next, previous: start });
    } catch (cause) {
      // The board on the server may be another one now, so the list is out of date.
      fail(cause);
      if (!(cause instanceof UnauthorizedError)) {
        await reload();
      }
    } finally {
      setIsAccepting(false);
    }
  };

  return {
    step,
    list,
    /** The week of the list, which stays on the screen while it is open. */
    monday: step.name === "list" ? step.monday : null,
    isOpen: step.name !== "closed",
    isAsking: step.name === "asking",
    isAccepting,
    ask: (monday: string, sees: AISight) => void ask(monday, sees),
    goOnWithout,
    change,
    accept: (cardId: string, day: string) => void accept(cardId, day),
    close,
  };
};
