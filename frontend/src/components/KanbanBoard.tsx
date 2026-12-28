"use client";

import { useState } from "react";
import { BoardToolbar, SourceMessages } from "@/components/BoardToolbar";
import { BoardView } from "@/components/BoardView";
import { CardDetails } from "@/components/CardDetails";
import { ChatSidebar } from "@/components/ChatSidebar";
import { Header } from "@/components/Header";
import { BackIcon } from "@/components/icons";
import { openButtonId } from "@/components/OpenCardButton";
import { PlanPanel } from "@/components/PlanPanel";
import { iconButtonClass, mainButtonClass, outlineButtonClass } from "@/components/styles";
import { ViewTabs } from "@/components/ViewTabs";
import { WeekNavigation } from "@/components/WeekNavigation";
import { WeekView } from "@/components/WeekView";
import {
  ApiError,
  sendChat,
  UnauthorizedError,
  type AIChange,
  type ChatMessage,
} from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { createId, moveCard, type CardFields } from "@/lib/kanban";
import { useBoard } from "@/lib/useBoard";
import { useCalendar } from "@/lib/useCalendar";
import { useChatOpen } from "@/lib/useChatOpen";
import { useLinearTasks } from "@/lib/useLinearTasks";
import { usePlan } from "@/lib/usePlan";
import { useToday } from "@/lib/useToday";
import { useView, useWeekLayout } from "@/lib/useView";
import { addDays, mondayOf } from "@/lib/week";

type KanbanBoardProps = {
  boardId: number;
  onLogout: () => void;
  onSessionExpired: () => void;
};

export const KanbanBoard = ({
  boardId,
  onLogout,
  onSessionExpired,
}: KanbanBoardProps) => {
  const {
    name,
    board,
    error,
    changeBoard,
    finishSaving,
    aiChange,
    showAiChange,
    undoAiChange,
    retryLoad,
    reload,
  } = useBoard(boardId, onSessionExpired);
  const linear = useLinearTasks(boardId, onSessionExpired);
  const today = useToday();
  const [view, setView] = useView(boardId);
  const [layout, setLayout] = useWeekLayout(boardId);
  // No choice means the week of today, also after midnight on Sunday.
  const [chosenMonday, setChosenMonday] = useState<string | null>(null);
  const thisMonday = mondayOf(today);
  const plan = usePlan(boardId, {
    board,
    today,
    finishSaving,
    onAccepted: (change) => showAiChange({ ...change, name: "plan" }),
    reload,
    onSessionExpired,
  });
  const monday = plan.monday ?? chosenMonday ?? thisMonday;
  const calendar = useCalendar(boardId, monday, onSessionExpired);
  // The chat also asks for a calendar with a problem, which may be over by now.
  const sees = { linear: linear.isOn, calendar: calendar.isOn };
  const showWeek = (next: string) =>
    setChosenMonday(next === thisMonday ? null : next);
  const [search, setSearch] = useState("");
  const [isChatOpen, setIsChatOpen] = useChatOpen(boardId);
  // The board is read-only while the AI works or a change is undone, so neither
  // overwrites the other.
  const [isWaiting, setIsLocked] = useState(false);
  const isLocked = isWaiting || plan.isAsking || plan.isAccepting;
  const [openCardId, setOpenCardId] = useState<string | null>(null);

  if (!board) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-sm text-[var(--text-muted)]">
        {error === "load" ? (
          <>
            <p role="alert">Could not load your board.</p>
            <button
              tabIndex={0}
              type="button"
              onClick={retryLoad}
              className={mainButtonClass}
            >
              Try again
            </button>
            <a tabIndex={0} href="#" className="text-[var(--text)] underline">
              All boards
            </a>
          </>
        ) : (
          <p role="status">Loading your board...</p>
        )}
      </main>
    );
  }

  const handleMoveCard = (cardId: string, overId: string) => {
    const columns = moveCard(board.columns, cardId, overId);
    if (columns !== board.columns) {
      changeBoard({ ...board, columns });
    }
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    changeBoard({
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    });
  };

  const handleAddCard = (columnId: string, fields: CardFields) => {
    const id = createId("card");
    changeBoard({
      cards: {
        ...board.cards,
        [id]: { id, ...fields },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    });
  };

  const handleEditCard = (cardId: string, fields: CardFields) => {
    changeBoard({
      ...board,
      cards: { ...board.cards, [cardId]: { id: cardId, ...fields } },
    });
  };

  const handleDeleteCard = (cardId: string) => {
    changeBoard({
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) => ({
        ...column,
        cardIds: column.cardIds.filter((id) => id !== cardId),
      })),
    });
  };

  const handleAsk = async (question: string, history: ChatMessage[]) => {
    setIsLocked(true);
    try {
      if (!(await finishSaving())) {
        throw new ApiError(
          "Your last change could not be saved, so the question was not sent."
        );
      }
      const answer = await sendChat(
        boardId,
        question,
        history,
        today,
        sees
      );
      if (answer.board && answer.previous) {
        showAiChange({
          board: answer.board,
          previous: answer.previous,
          name: "AI change",
        });
      }
      if (calendar.isOn && Boolean(answer.calendarProblem) !== Boolean(calendar.problem)) {
        calendar.refresh();
      }
      return answer;
    } catch (cause) {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
      }
      throw cause;
    } finally {
      setIsLocked(false);
    }
  };

  const handleUndo = async (change: AIChange) => {
    setIsLocked(true);
    if (!(await undoAiChange(change)) && plan.isOpen) {
      // The board is another one now, so the list is out of date.
      plan.close();
    }
    setIsLocked(false);
  };

  const handleCloseCard = () => {
    setOpenCardId(null);
    // Back to the card, which may have moved and so be another element now.
    requestAnimationFrame(
      () => openCardId && document.getElementById(openButtonId(openCardId))?.focus()
    );
  };

  const openCard = openCardId ? board.cards[openCardId] : undefined;
  const query = search.trim().toLowerCase();
  const isFound = ({ title }: { title: string }) =>
    title.toLowerCase().includes(query);
  const isPlanShown = plan.isOpen && view === "week";
  const isWeekKept = plan.isAsking || plan.list !== null;

  const problem =
    error === "save" || error === "undo" ? (
      <p
        role="alert"
        className="fixed inset-x-4 bottom-6 z-30 rounded-lg border border-[var(--error)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--error)] shadow-[var(--shadow)] sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2"
      >
        {error === "save"
          ? "Your change could not be saved."
          : "The change could not be undone. The board may have changed somewhere else."}{" "}
        The board has been reloaded.
      </p>
    ) : null;

  return (
    <div className="flex min-h-dvh flex-col sm:h-dvh">
      <Header
        title={name}
        onLogout={onLogout}
        back={
          <a
            href="#"
            tabIndex={0}
            aria-label="All boards"
            title="All boards"
            className={`${iconButtonClass} -ml-2 hover:text-[var(--text)]`}
          >
            <BackIcon />
          </a>
        }
        tabs={
          <>
            <ViewTabs view={view} onView={setView} isLocked={isWeekKept} />
            {view === "week" ? (
              <WeekNavigation
                title={`${formatDay(monday)} to ${formatDay(addDays(monday, 6))}`}
                isThisWeek={monday === thisMonday}
                onBefore={() => showWeek(addDays(monday, -7))}
                onAfter={() => showWeek(addDays(monday, 7))}
                onThisWeek={() => showWeek(thisMonday)}
                isLocked={isLocked || isWeekKept}
                layout={layout}
                onLayout={setLayout}
              />
            ) : null}
          </>
        }
        actions={
          <>
            <BoardToolbar
              search={search}
              onSearch={setSearch}
              linear={linear}
              calendar={calendar}
              isLocked={isWeekKept}
              undoName={aiChange && !isLocked ? aiChange.name : null}
              onUndo={() => aiChange && void handleUndo(aiChange)}
            />
            {isPlanShown ? null : (
              <button
                type="button"
                tabIndex={0}
                aria-expanded={isChatOpen}
                onClick={() => setIsChatOpen(!isChatOpen)}
                className={outlineButtonClass}
              >
                Ask the AI
              </button>
            )}
            {view === "week" ? (
              <button
                type="button"
                tabIndex={0}
                onClick={() => plan.ask(monday, sees)}
                // Not before it is known what is switched on, or for a week that is over.
                disabled={
                  linear.isSetUp === null ||
                  calendar.isSetUp === null ||
                  addDays(monday, 6) < today ||
                  isLocked ||
                  plan.list !== null
                }
                className={mainButtonClass}
              >
                Plan my week
              </button>
            ) : null}
          </>
        }
      />

      <SourceMessages linear={linear} calendar={calendar} />
      <main className="relative flex min-h-0 flex-1 flex-col">
        {view === "week" ? (
          <WeekView
            layout={layout}
            board={board}
            tasks={linear.tasks}
            isFound={isFound}
            isSearching={query !== ""}
            today={today}
            monday={monday}
            events={calendar.events}
            isLocked={isLocked}
            loads={plan.list?.loads ?? null}
            plan={plan.isOpen ? <PlanPanel plan={plan} board={board} today={today} /> : null}
            onDate={(cardId, dueDate) => {
              const { title, details } = board.cards[cardId];
              handleEditCard(cardId, { title, details, dueDate });
            }}
            onOpenCard={setOpenCardId}
          />
        ) : (
          <BoardView
            board={board}
            tasks={linear.tasks}
            isFound={isFound}
            isSearching={query !== ""}
            today={today}
            isLocked={isLocked}
            onMoveCard={handleMoveCard}
            onRenameColumn={handleRenameColumn}
            onAddCard={handleAddCard}
            onOpenCard={setOpenCardId}
          />
        )}
        <ChatSidebar
          isOpen={isChatOpen && !isPlanShown}
          isMain={view === "board"}
          sees={sees}
          calendarProblem={calendar.isOn ? calendar.problem : ""}
          onClose={() => setIsChatOpen(false)}
          onAsk={handleAsk}
        />
      </main>

      {openCard ? (
        <CardDetails
          key={openCard.id}
          card={openCard}
          columns={board.columns}
          today={today}
          isReadOnly={plan.list !== null}
          onEdit={handleEditCard}
          onMove={handleMoveCard}
          onDelete={(cardId) => {
            handleDeleteCard(cardId);
            handleCloseCard();
          }}
          onClose={handleCloseCard}
        >
          {problem}
        </CardDetails>
      ) : (
        problem
      )}
    </div>
  );
};
