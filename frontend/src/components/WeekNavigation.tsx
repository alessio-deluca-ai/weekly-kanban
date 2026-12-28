type WeekNavigationProps = {
  title: string;
  isThisWeek: boolean;
  onBefore: () => void;
  onAfter: () => void;
  onThisWeek: () => void;
};

const buttonClass =
  "rounded-lg bg-[var(--card)] px-3 py-2 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]";

export const WeekNavigation = ({
  title,
  isThisWeek,
  onBefore,
  onAfter,
  onThisWeek,
}: WeekNavigationProps) => (
  <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
    <button
      type="button"
      onClick={onBefore}
      aria-label="Week before"
      title="Week before"
      className={buttonClass}
    >
      &larr;
    </button>
    <button
      type="button"
      onClick={onAfter}
      aria-label="Week after"
      title="Week after"
      className={buttonClass}
    >
      &rarr;
    </button>
    <button
      type="button"
      onClick={onThisWeek}
      disabled={isThisWeek}
      className={buttonClass}
    >
      This week
    </button>
    <h2 className="text-sm font-semibold text-[var(--text)]">{title}</h2>
  </div>
);
