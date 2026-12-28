import type { ReactNode } from "react";
import { LogOutIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { iconButtonClass } from "@/components/styles";

type HeaderProps = {
  title: string;
  onLogout: () => void;
  /** Shown before the title. */
  back?: ReactNode;
  /** Shown before the log out button. */
  actions?: ReactNode;
};

export const Header = ({ title, onLogout, back, actions }: HeaderProps) => (
  <header className="flex min-h-[64px] items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--panel)] px-4 py-3">
    <div className="flex min-w-0 items-center gap-3">
      {back}
      <Logo className="h-8 w-8" />
      <h1 className="truncate font-display text-lg font-semibold text-[var(--text)]">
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
        className={`${iconButtonClass} hover:text-[var(--text)]`}
      >
        <LogOutIcon />
      </button>
    </div>
  </header>
);
