"use client";

import { useCallback, useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";

type Session = "loading" | "signed-in" | "signed-out";

export const App = () => {
  const [session, setSession] = useState<Session>("loading");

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
  return (
    <KanbanBoard
      onLogout={handleLogout}
      onSessionExpired={handleSessionExpired}
    />
  );
};
