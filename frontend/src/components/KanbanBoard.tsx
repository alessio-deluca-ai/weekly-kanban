"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ChatSidebar } from "@/components/ChatSidebar";
import { ChatIcon, LogOutIcon } from "@/components/icons";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import {
  ApiError,
  sendChat,
  UnauthorizedError,
  type ChatMessage,
} from "@/lib/api";
import { createId, moveCard } from "@/lib/kanban";
import { useBoard } from "@/lib/useBoard";

type KanbanBoardProps = {
  onLogout: () => void;
  onSessionExpired: () => void;
};

export const KanbanBoard = ({
  onLogout,
  onSessionExpired,
}: KanbanBoardProps) => {
  const { board, error, changeBoard, finishSaving, showBoard, retryLoad } =
    useBoard(onSessionExpired);
  const [isChatOpen, setIsChatOpen] = useState(() => window.innerWidth >= 1280);
  // The board is read-only while the AI works, so neither overwrites the other.
  const [isAsking, setIsAsking] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    // A short press starts a drag, so a swipe still scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  if (!board) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-sm font-medium text-[var(--gray-text)]">
        {error === "load" ? (
          <>
            <p role="alert">Could not load your board.</p>
            <button
              type="button"
              onClick={retryLoad}
              className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110"
            >
              Try again
            </button>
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

  const handleAddCard = (columnId: string, title: string, details: string) => {
    const id = createId("card");
    changeBoard({
      cards: {
        ...board.cards,
        [id]: { id, title, details },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    });
  };

  const handleEditCard = (cardId: string, title: string, details: string) => {
    changeBoard({
      ...board,
      cards: { ...board.cards, [cardId]: { id: cardId, title, details } },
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
    setIsAsking(true);
    try {
      if (!(await finishSaving())) {
        throw new ApiError(
          "Your last change could not be saved, so the question was not sent."
        );
      }
      const answer = await sendChat(question, history);
      if (answer.board) {
        showBoard(answer.board);
      }
      return answer.reply;
    } catch (cause) {
      if (cause instanceof UnauthorizedError) {
        onSessionExpired();
      }
      throw cause;
    } finally {
      setIsAsking(false);
    }
  };

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <div
      className={clsx(
        "flex min-h-dvh flex-col sm:h-dvh",
        isChatOpen && "lg:pr-[320px]"
      )}
    >
      <header className="flex items-center justify-between gap-4 border-b border-[var(--stroke)] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="h-6 w-1.5 rounded-full bg-[var(--accent-yellow)]" />
          <h1 className="font-display text-xl font-semibold text-[var(--navy-dark)]">
            Kanban Studio
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {isChatOpen ? null : (
            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              className="flex items-center gap-2 rounded-lg bg-[var(--secondary-purple)] px-3 py-2 text-sm font-semibold text-white transition hover:brightness-110"
            >
              <ChatIcon />
              Ask AI
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="rounded-lg p-2.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
          >
            <LogOutIcon />
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <section
            aria-label="Board"
            inert={isAsking}
            className={clsx(
              // Columns stack on a phone. Otherwise they share the full width, and
              // scroll sideways once they reach their minimum width.
              "grid flex-1 gap-3 p-4 transition-opacity",
              "sm:min-h-0 sm:auto-cols-[minmax(208px,1fr)] sm:grid-flow-col sm:grid-rows-[minmax(0,1fr)] sm:overflow-x-auto",
              isAsking && "opacity-60"
            )}
          >
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cardIds.map((cardId) => board.cards[cardId])}
                onRename={handleRenameColumn}
                onAddCard={handleAddCard}
                onEditCard={handleEditCard}
                onDeleteCard={handleDeleteCard}
              />
            ))}
          </section>
          <DragOverlay>
            {activeCard ? <KanbanCardPreview card={activeCard} /> : null}
          </DragOverlay>
        </DndContext>
      </main>

      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onAsk={handleAsk}
      />

      {error === "save" ? (
        <p
          role="alert"
          className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-medium text-red-700 shadow-[var(--shadow)]"
        >
          Your change could not be saved. The board has been reloaded.
        </p>
      ) : null}
    </div>
  );
};
