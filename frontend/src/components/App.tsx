"use client";

import { useCallback, useEffect, useState } from "react";
import { BoardList } from "@/components/BoardList";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LinearBoard } from "@/components/LinearBoard";
import { LoginForm } from "@/components/LoginForm";
import { useBoardId } from "@/lib/useBoardId";

type Session = "loading" | "signed-in" | "signed-out";

export const App = () => {
  const [session, setSession] = useState<Session>("loading");
  const boardId = useBoardId();

  useEffect(() => {
    fetch("/api/me")
      .then((response) => setSession(response.ok ? "signed-in" : "signed-out"))
      .catch(() => setSession("signed-out"));
  }, []);

  const handleSessionExpired = useCallback(() => setSession("signed-out"), []);

  const handleLogout = async () => {
    const response = await fetch("/api/logout", { method: "POST" });
    if (response.ok) {
      setSession("signed-out");
    }
  };

  if (session === "loading") {
    return null;
  }
  if (session === "signed-out") {
    return <LoginForm onLogin={() => setSession("signed-in")} />;
  }
  if (boardId === null) {
    return (
      <BoardList
        onLogout={handleLogout}
        onSessionExpired={handleSessionExpired}
      />
    );
  }
  if (boardId === "linear") {
    return (
      <LinearBoard
        onLogout={handleLogout}
        onSessionExpired={handleSessionExpired}
      />
    );
  }
  return (
    <KanbanBoard
      key={boardId}
      boardId={boardId}
      onLogout={handleLogout}
      onSessionExpired={handleSessionExpired}
    />
  );
};
