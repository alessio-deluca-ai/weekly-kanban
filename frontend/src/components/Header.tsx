import type { ReactNode } from "react";
import { LogOutIcon } from "@/components/icons";

type HeaderProps = {
  title: string;
  onLogout: () => void;
  /** Shown before the title. */
  back?: ReactNode;
  /** Shown before the log out button. */
  actions?: ReactNode;
};

export const Header = ({ title, onLogout, back, actions }: HeaderProps) => (
  <header className="flex items-center justify-between gap-4 border-b border-[var(--stroke)] bg-white px-4 py-3">
    <div className="flex min-w-0 items-center gap-3">
      {back}
      <span className="h-6 w-1.5 shrink-0 rounded-full bg-[var(--accent-yellow)]" />
      <h1 className="truncate font-display text-xl font-semibold text-[var(--navy-dark)]">
        {title}
      </h1>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {actions}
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
);
