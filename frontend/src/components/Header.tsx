import type { ReactNode } from "react";
import { LogOutIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { iconButtonClass } from "@/components/styles";

type HeaderProps = {
  title: string;
  onLogout: () => void;
  /** Shown before the title. */
  back?: ReactNode;
  /** Shown after the title. */
  tabs?: ReactNode;
  /** Shown on the right, before the log out button. */
  actions?: ReactNode;
};

/** One line, more on a phone. The title gets shorter first, then the rest goes on to a second line. */
export const Header = ({ title, onLogout, back, tabs, actions }: HeaderProps) => (
  <header className="flex min-h-[64px] shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-8 2xl:gap-x-6">
    <div className="flex min-w-[128px] max-w-max flex-1 items-center gap-2">
      {back}
      <Logo className="h-6 w-6" />
      <h1 title={title} className="truncate text-lg font-semibold text-[var(--text)]">
        {title}
      </h1>
    </div>
    {tabs}
    <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 max-sm:order-last max-sm:w-full 2xl:gap-x-6">
      {actions}
    </div>
    <button
      type="button"
      tabIndex={0}
      onClick={onLogout}
      aria-label="Log out"
      title="Log out"
      className={`${iconButtonClass} -mr-2 max-sm:ml-auto hover:text-[var(--text)]`}
    >
      <LogOutIcon />
    </button>
  </header>
);
