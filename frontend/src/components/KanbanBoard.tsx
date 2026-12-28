"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { BoardToolbar, SourceMessages } from "@/components/BoardToolbar";
import { ChatSidebar } from "@/components/ChatSidebar";
import { Header } from "@/components/Header";
import { BackIcon, ChatIcon } from "@/components/icons";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { PlanPanel } from "@/components/PlanPanel";
import { greyButtonClass, iconButtonClass, mainButtonClass } from "@/components/styles";
import { WeekView } from "@/components/WeekView";
import {
  ApiError,
  sendChat,
  UnauthorizedError,
  type AIChange,
  type ChatMessage,
} from "@/lib/api";
import { findDropTarget } from "@/lib/dropTarget";
import { createId, moveCard, type CardFields } from "@/lib/kanban";
import { matchColumn } from "@/lib/linearMatch";
import { dropAnimation } from "@/lib/reducedMotion";
import { useBoard } from "@/lib/useBoard";
import { useCalendar } from "@/lib/useCalendar";
import { useDragSensors } from "@/lib/useDragSensors";
import { useLinearTasks } from "@/lib/useLinearTasks";
import { usePlan } from "@/lib/usePlan";
import { useToday } from "@/lib/useToday";
import { useView } from "@/lib/useView";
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
  const [search, setSearch] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(() => window.innerWidth >= 1280);
  // The board is read-only while the AI works or a change is undone, so neither
  // overwrites the other.
  const [isWaiting, setIsLocked] = useState(false);
  const isLocked = isWaiting || plan.isAsking || plan.isAccepting;
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const sensors = useDragSensors();

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  if (!board) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-sm text-[var(--text-muted)]">
        {error === "load" ? (
          <>
            <p role="alert">Could not load your board.</p>
            <button
              type="button"
              onClick={retryLoad}
              className={mainButtonClass}
            >
              Try again
            </button>
            <a href="#" className="text-[var(--text)] underline">
              All boards
            </a>
          </>
        ) : (
          <p role="status">Loading your board...</p>
        )}
      </main>
    );
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);

    if (!over || active.id === over.id) {
      return;
    }

    const columns = moveCard(
      board.columns,
      active.id as string,
      over.id as string
    );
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

  const handleDeleteCard = (columnId: string, cardId: string) => {
    changeBoard({
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              cardIds: column.cardIds.filter((id) => id !== cardId),
            }
          : column
      ),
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

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  const query = search.trim().toLowerCase();
  const isFound = ({ title }: { title: string }) =>
    title.toLowerCase().includes(query);
  const tasksIn = (columnId: string) =>
    linear.tasks.filter(
      (task) => matchColumn(board.columns, task.state).id === columnId
    );
  // Cards in the last column are finished, so they are never late.
  const todayIn = (columnId?: string) =>
    columnId === board.columns.at(-1)?.id ? null : today;

  return (
    <div
      className={clsx(
        "flex min-h-dvh flex-col sm:h-dvh",
        (isChatOpen || plan.isOpen) && "lg:pr-[320px]"
      )}
    >
      <Header
        title={name}
        onLogout={onLogout}
        back={
          <a
            href="#"
            aria-label="All boards"
            title="All boards"
            className={`${iconButtonClass} -ml-2 hover:text-[var(--text)]`}
          >
            <BackIcon />
          </a>
        }
        actions={
          <>
            {view === "week" ? (
              <button
                type="button"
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
            {isChatOpen || plan.isOpen ? null : (
              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                className={clsx(
                  view === "week" ? greyButtonClass : mainButtonClass,
                  "flex items-center gap-2"
                )}
              >
                <ChatIcon />
                Ask AI
              </button>
            )}
          </>
        }
      >
        <BoardToolbar
          view={view}
          onView={setView}
          search={search}
          onSearch={setSearch}
          linear={linear}
          calendar={calendar}
          isLocked={plan.isAsking || plan.list !== null}
          undoName={aiChange && !isLocked ? aiChange.name : null}
          onUndo={() => aiChange && void handleUndo(aiChange)}
        />
      </Header>

      <main className="flex min-h-0 flex-1 flex-col">
        <SourceMessages linear={linear} calendar={calendar} />
        {view === "week" ? (
          <WeekView
            board={board}
            tasks={linear.tasks}
            isFound={isFound}
            isSearching={query !== ""}
            today={today}
            monday={monday}
            onMonday={(next) => setChosenMonday(next === thisMonday ? null : next)}
            events={calendar.events}
            isLocked={isLocked}
            loads={plan.list?.loads ?? null}
            onEditCard={handleEditCard}
            onDeleteCard={handleDeleteCard}
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={findDropTarget(board.columns)}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <section
              aria-label="Board"
              inert={isLocked}
              className={clsx(
                // Columns stack on a phone. Otherwise they share the full width, and
                // scroll sideways once they reach their minimum width.
                "grid flex-1 gap-3 px-4 pb-4 transition-opacity",
                "sm:min-h-0 sm:auto-cols-[minmax(208px,1fr)] sm:grid-flow-col sm:grid-rows-[minmax(0,1fr)] sm:overflow-x-auto",
                isLocked && "opacity-75"
              )}
            >
              {board.columns.map((column) => (
                <KanbanColumn
                  key={column.id}
                  column={column}
                  cards={column.cardIds
                    .map((cardId) => board.cards[cardId])
                    .filter(isFound)}
                  tasks={tasksIn(column.id).filter(isFound)}
                  today={todayIn(column.id)}
                  isSearching={query !== ""}
                  onRename={handleRenameColumn}
                  onAddCard={handleAddCard}
                  onEditCard={handleEditCard}
                  onDeleteCard={handleDeleteCard}
                />
              ))}
            </section>
            <DragOverlay dropAnimation={dropAnimation()}>
              {activeCard ? (
                <KanbanCardPreview
                  card={activeCard}
                  today={todayIn(
                    board.columns.find(({ cardIds }) =>
                      cardIds.includes(activeCard.id)
                    )?.id
                  )}
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </main>

      <ChatSidebar
        isOpen={isChatOpen && !plan.isOpen}
        isMain={view === "board"}
        sees={sees}
        calendarProblem={calendar.isOn ? calendar.problem : ""}
        onClose={() => setIsChatOpen(false)}
        onAsk={handleAsk}
      />

      {plan.isOpen ? <PlanPanel plan={plan} board={board} today={today} /> : null}

      {error === "save" || error === "undo" ? (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-6 z-30 rounded-lg border border-[var(--error)] bg-[var(--card)] px-4 py-3 text-sm sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 text-[var(--error)] shadow-[var(--shadow)]"
        >
          {error === "save"
            ? "Your change could not be saved."
            : "The change could not be undone. The board may have changed somewhere else."}{" "}
          The board has been reloaded.
        </p>
      ) : null}
    </div>
  );
};
