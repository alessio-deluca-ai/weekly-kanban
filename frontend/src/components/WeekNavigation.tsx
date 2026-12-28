type WeekNavigationProps = {
  title: string;
  isThisWeek: boolean;
  onBefore: () => void;
  onAfter: () => void;
  onThisWeek: () => void;
  /** Whether the week must stay as it is. */
  isLocked: boolean;
  /** Null if this week cannot be planned. */
  onPlan: (() => void) | null;
};

const buttonClass =
  "rounded-lg bg-[var(--card)] px-3 py-2 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]";

export const WeekNavigation = ({
  title,
  isThisWeek,
  onBefore,
  onAfter,
  onThisWeek,
  isLocked,
  onPlan,
}: WeekNavigationProps) => (
  <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
    <button
      type="button"
      onClick={onBefore}
      disabled={isLocked}
      aria-label="Week before"
      title="Week before"
      className={buttonClass}
    >
      &larr;
    </button>
    <button
      type="button"
      onClick={onAfter}
      disabled={isLocked}
      aria-label="Week after"
      title="Week after"
      className={buttonClass}
    >
      &rarr;
    </button>
    <button
      type="button"
      onClick={onThisWeek}
      disabled={isThisWeek || isLocked}
      className={buttonClass}
    >
      This week
    </button>
    <h2 className="text-sm font-semibold text-[var(--text)]">{title}</h2>
    <button
      type="button"
      onClick={onPlan ?? undefined}
      disabled={!onPlan || isLocked}
      className="rounded-lg border border-[var(--text-muted)] px-3 py-2 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:border-[var(--line)] disabled:text-[var(--text-muted)] sm:ml-2"
    >
      Plan my week
    </button>
  </div>
);
