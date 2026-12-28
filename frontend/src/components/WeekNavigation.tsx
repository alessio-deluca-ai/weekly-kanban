import { iconButtonClass, textButtonClass } from "@/components/styles";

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
  <div className="flex items-center gap-1 text-sm max-[1359px]:order-last max-[1359px]:w-full">
    <button
      type="button"
      tabIndex={0}
      onClick={onBefore}
      disabled={isLocked}
      aria-label="Week before"
      title="Week before"
      className={`${iconButtonClass} -ml-2`}
    >
      &larr;
    </button>
    <button
      type="button"
      tabIndex={0}
      onClick={onAfter}
      disabled={isLocked}
      aria-label="Week after"
      title="Week after"
      className={iconButtonClass}
    >
      &rarr;
    </button>
    <h2 className="mr-3 whitespace-nowrap text-[var(--text)]">{title}</h2>
    <button
      type="button"
      tabIndex={0}
      onClick={onThisWeek}
      disabled={isThisWeek || isLocked}
      className={textButtonClass}
    >
      This week
    </button>
  </div>
);
