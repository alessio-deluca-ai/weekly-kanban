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
        [id]: { id, title, details: details || "No details yet." },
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
      className={clsx("relative overflow-hidden", isChatOpen && "xl:pr-[340px]")}
    >
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col gap-10 px-6 pb-16 pt-12">
        <header className="flex flex-col gap-6 rounded-[32px] border border-[var(--stroke)] bg-white/80 p-8 shadow-[var(--shadow)] backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                Single Board Kanban
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--navy-dark)]">
                Kanban Studio
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--gray-text)]">
                Keep momentum visible. Rename columns, drag cards between stages,
                and capture quick notes without getting buried in settings.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                Focus
              </p>
              <p className="mt-2 text-lg font-semibold text-[var(--primary-blue)]">
                One board. Five columns. Zero clutter.
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="mt-3 rounded-full border border-[var(--stroke)] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:text-[var(--navy-dark)]"
              >
                Log out
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                {column.title}
              </div>
            ))}
          </div>
        </header>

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
              "grid transition-opacity",
              isChatOpen
                ? "gap-4 pb-10 lg:grid-cols-[repeat(5,minmax(190px,1fr))] lg:overflow-x-auto"
                : "gap-6 lg:grid-cols-5",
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
            {activeCard ? (
              <div className="w-[260px]">
                <KanbanCardPreview card={activeCard} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      <ChatSidebar
        isOpen={isChatOpen}
        onToggle={() => setIsChatOpen((prev) => !prev)}
        onAsk={handleAsk}
      />

      {error === "save" ? (
        <p
          role="alert"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-2xl border border-red-200 bg-white px-5 py-3 text-sm font-medium text-red-700 shadow-[var(--shadow)]"
        >
          Your change could not be saved. The board has been reloaded.
        </p>
      ) : null}
    </div>
  );
};
