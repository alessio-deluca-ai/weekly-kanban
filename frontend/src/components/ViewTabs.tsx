import clsx from "clsx";
import type { View } from "@/lib/useView";

const VIEWS = [
  ["board", "Board"],
  ["week", "Week"],
] as const;

type ViewTabsProps = { view: View; onView: (view: View) => void; isLocked: boolean };

export const ViewTabs = ({ view, onView, isLocked }: ViewTabsProps) => (
  <div role="group" aria-label="View" className="flex gap-4 text-sm font-semibold 2xl:gap-6">
    {VIEWS.map(([value, label]) => (
      <button
        key={value}
        type="button"
        tabIndex={0}
        aria-pressed={view === value}
        disabled={isLocked}
        onClick={() => onView(value)}
        className={clsx(
          "border-y-2 border-t-transparent py-2 transition",
          view === value
            ? "border-b-[var(--accent)] text-[var(--text)]"
            : "border-b-transparent text-[var(--text-soft)] hover:text-[var(--text)]"
        )}
      >
        {label}
      </button>
    ))}
  </div>
);
