import { greyButtonClass, outlineButtonClass } from "@/components/styles";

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
      className={greyButtonClass}
    >
      &larr;
    </button>
    <button
      type="button"
      onClick={onAfter}
      disabled={isLocked}
      aria-label="Week after"
      title="Week after"
      className={greyButtonClass}
    >
      &rarr;
    </button>
    <button
      type="button"
      onClick={onThisWeek}
      disabled={isThisWeek || isLocked}
      className={greyButtonClass}
    >
      This week
    </button>
    <h2 className="text-sm font-semibold text-[var(--text)]">{title}</h2>
    <button
      type="button"
      onClick={onPlan ?? undefined}
      disabled={!onPlan || isLocked}
      className={`${outlineButtonClass} sm:ml-2`}
    >
      Plan my week
    </button>
  </div>
);
