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
  /** Shown after the title, or below it if there is no room. */
  children?: ReactNode;
};

export const Header = ({ title, onLogout, back, actions, children }: HeaderProps) => (
  <header className="@container px-4 py-3">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:min-w-[180px] @min-[1080px]:max-w-[320px] @min-[1080px]:flex-none">
        {back}
        <Logo className="h-8 w-8" />
        <h1 className="truncate text-lg font-semibold text-[var(--text)]">{title}</h1>
      </div>
      {children ? (
        <div className="order-last flex w-full flex-wrap items-center gap-x-4 gap-y-2 @min-[1080px]:order-none @min-[1080px]:w-auto @min-[1080px]:flex-1">
          {children}
        </div>
      ) : null}
      <div className="ml-auto flex shrink-0 items-center gap-2">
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
    </div>
  </header>
);
