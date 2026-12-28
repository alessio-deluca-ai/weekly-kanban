import clsx from "clsx";
import { iconButtonClass, textButtonClass } from "@/components/styles";
import type { WeekLayout } from "@/lib/useView";

const LAYOUTS = [
  ["columns", "Columns"],
  ["list", "List"],
] as const;

type LayoutSwitchProps = { layout: WeekLayout; onLayout: (layout: WeekLayout) => void };

const LayoutSwitch = ({ layout, onLayout }: LayoutSwitchProps) => (
  <div role="group" aria-label="Week as" className="flex rounded-lg bg-[var(--panel)] sm:ml-3">
    {LAYOUTS.map(([value, label]) => (
      <button
        key={value}
        type="button"
        tabIndex={0}
        aria-pressed={layout === value}
        onClick={() => onLayout(value)}
        className={clsx(
          "rounded-lg px-2 py-1 text-xs transition max-sm:p-3",
          layout === value
            ? "bg-[var(--hover)] text-[var(--text)]"
            : "text-[var(--text-muted)] hover:text-[var(--text)]"
        )}
      >
        {label}
      </button>
    ))}
  </div>
);

type WeekNavigationProps = {
  title: string;
  isThisWeek: boolean;
  onBefore: () => void;
  onAfter: () => void;
  onThisWeek: () => void;
  /** Whether the week must stay as it is. */
  isLocked: boolean;
  layout: WeekLayout;
  onLayout: (layout: WeekLayout) => void;
};

export const WeekNavigation = ({
  title,
  isThisWeek,
  onBefore,
  onAfter,
  onThisWeek,
  isLocked,
  layout,
  onLayout,
}: WeekNavigationProps) => (
  <div className="flex flex-wrap items-center gap-1 text-sm max-[1359px]:order-last max-[1359px]:w-full">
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
      className={`${textButtonClass} whitespace-nowrap`}
    >
      This week
    </button>
    <LayoutSwitch layout={layout} onLayout={onLayout} />
  </div>
);
