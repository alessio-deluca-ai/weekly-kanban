import { useState, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import { fieldClass, mainButtonClass } from "@/components/styles";

type LoginFormProps = {
  onLogin: () => void;
};

const inputClass = `${fieldClass} mt-2 w-full font-normal`;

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
        className="w-full max-w-sm space-y-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-8 shadow-[var(--shadow)]"
      >
        <div>
          <Logo className="h-[56px] w-[56px]" />
          <h1 className="mt-4 text-xl font-semibold text-[var(--text)]">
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
          <p role="alert" className="text-sm text-[var(--error)]">
            {error}
          </p>
        ) : null}
        <button
          tabIndex={0}
          type="submit"
          className={`${mainButtonClass} w-full`}
        >
          Sign in
        </button>
      </form>
    </main>
  );
};
