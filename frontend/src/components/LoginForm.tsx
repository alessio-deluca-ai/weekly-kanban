import { useState, type FormEvent } from "react";
import { Logo } from "@/components/Logo";

type LoginFormProps = {
  onLogin: () => void;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm font-medium text-[var(--text)] transition";

export const LoginForm = ({ onLogin }: LoginFormProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (response.ok) {
        onLogin();
      } else if (response.status === 401) {
        setError("Incorrect username or password.");
      } else {
        setError("Could not sign in. Please try again.");
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-[32px] border border-[var(--line)] bg-[var(--panel)] p-8 shadow-[var(--shadow)]"
      >
        <div>
          <Logo className="h-14 w-14" />
          <h1 className="mt-4 font-display text-3xl font-semibold text-[var(--text)]">
            Kanban Studio
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Sign in to see your board.
          </p>
        </div>
        <label className="block text-sm font-semibold text-[var(--text)]">
          Username
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            className={inputClass}
            required
          />
        </label>
        <label className="block text-sm font-semibold text-[var(--text)]">
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            className={inputClass}
            required
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm font-medium text-[var(--error)]">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="w-full rounded-full bg-[var(--accent)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--on-accent)] transition hover:brightness-110"
        >
          Sign in
        </button>
      </form>
    </main>
  );
};
