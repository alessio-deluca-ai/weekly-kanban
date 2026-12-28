import { quietButtonClass } from "@/components/styles";

type WeekNavigationProps = {
  title: string;
  isThisWeek: boolean;
  onBefore: () => void;
  onAfter: () => void;
  onThisWeek: () => void;
  /** Whether the week must stay as it is. */
  isLocked: boolean;
};

export const WeekNavigation = ({
  title,
  isThisWeek,
  onBefore,
  onAfter,
  onThisWeek,
  isLocked,
}: WeekNavigationProps) => (
  <div className="flex flex-wrap items-center gap-1 px-2">
    <button
      type="button"
      onClick={onBefore}
      disabled={isLocked}
      aria-label="Week before"
      title="Week before"
      className={quietButtonClass}
    >
      &larr;
    </button>
    <button
      type="button"
      onClick={onAfter}
      disabled={isLocked}
      aria-label="Week after"
      title="Week after"
      className={quietButtonClass}
    >
      &rarr;
    </button>
    <h2 className="mx-2 text-sm text-[var(--text)]">{title}</h2>
    <button
      type="button"
      onClick={onThisWeek}
      disabled={isThisWeek || isLocked}
      className={quietButtonClass}
    >
      This week
    </button>
  </div>
);
