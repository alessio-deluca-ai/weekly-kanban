import { RefreshIcon } from "@/components/icons";
import { iconButtonClass, outlineButtonClass, quietFieldClass } from "@/components/styles";
import type { useCalendar } from "@/lib/useCalendar";
import type { useLinearTasks } from "@/lib/useLinearTasks";
import type { View } from "@/lib/useView";
import clsx from "clsx";

type BoardToolbarProps = {
  view: View;
  onView: (view: View) => void;
  search: string;
  onSearch: (search: string) => void;
  linear: ReturnType<typeof useLinearTasks>;
  calendar: ReturnType<typeof useCalendar>;
  /** Whether the view and the switches must stay as they are. */
  isLocked: boolean;
  /** What can be undone, or null if there is nothing. */
  undoName: string | null;
  onUndo: () => void;
};

const VIEWS = [
  ["board", "Board"],
  ["week", "Week"],
] as const;

type SwitchProps = {
  label: string;
  source: { isSetUp: boolean | null; isOn: boolean; setIsOn: (isOn: boolean) => void };
  isLocked: boolean;
};

const Switch = ({ label, source, isLocked }: SwitchProps) => (
  <label className="flex items-center gap-2 text-sm text-[var(--text)]">
    <input
      type="checkbox"
      role="switch"
      checked={source.isOn}
      disabled={!source.isSetUp || isLocked}
      onChange={(event) => source.setIsOn(event.target.checked)}
      className="h-4 w-4 accent-[var(--accent)]"
    />
    {label}
  </label>
);

/** The latest of the times that Linear and the calendar were loaded. */
const lastUpdate = ({ linear, calendar }: Pick<BoardToolbarProps, "linear" | "calendar">) =>
  [linear.isOn && linear.updatedAt, calendar.isOn && calendar.updatedAt]
    .filter((time) => time instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())
    .at(0);

/** Board or week, Undo, the search box, and what comes from Linear and the calendar. */
export const BoardToolbar = ({
  view,
  onView,
  search,
  onSearch,
  linear,
  calendar,
  isLocked,
  undoName,
  onUndo,
}: BoardToolbarProps) => {
  const updatedAt = lastUpdate({ linear, calendar });
  const refresh = () => {
    if (linear.isOn) {
      void linear.refresh();
    }
    if (calendar.isOn) {
      calendar.refresh();
    }
  };

  return (
    <>
      <div
        role="group"
        aria-label="View"
        className="flex rounded-lg bg-[var(--panel)] p-1 text-sm"
      >
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            disabled={isLocked}
            onClick={() => onView(value)}
            className={clsx(
              "rounded-lg px-3 py-1 font-semibold transition touch:py-2",
              view === value
                ? "bg-[var(--hover)] text-[var(--text)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Switch label="Linear tasks" source={linear} isLocked={isLocked} />
      <Switch label="Calendar" source={calendar} isLocked={isLocked} />
      <div className="flex items-center gap-1 max-sm:w-full">
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          aria-label="Search cards"
          placeholder="Search cards"
          className={`${quietFieldClass} w-full sm:w-[176px]`}
        />
        {linear.isOn || calendar.isOn ? (
          <button
            type="button"
            onClick={refresh}
            disabled={linear.isLoading || isLocked}
            aria-label="Refresh"
            title={
              updatedAt
                ? `Refresh. Last update: ${updatedAt.toLocaleTimeString("en-GB")}`
                : "Refresh"
            }
            className={`${iconButtonClass} hover:text-[var(--text)] disabled:opacity-50`}
          >
            <RefreshIcon />
          </button>
        ) : null}
      </div>
      {undoName ? (
        <button
          type="button"
          onClick={onUndo}
          title={`Bring the board back to how it was before the ${undoName}`}
          className={outlineButtonClass}
        >
          Undo {undoName}
        </button>
      ) : null}
    </>
  );
};

/** What the user must know about Linear and the calendar. */
export const SourceMessages = ({
  linear,
  calendar,
}: Pick<BoardToolbarProps, "linear" | "calendar">) => {
  const notes = [
    linear.isSetUp === false &&
      "To turn them on, add LINEAR_API_KEY to .env and start the app again.",
    calendar.isSetUp === false &&
      "To turn it on, add GOOGLE_CALENDAR_ICS_URL to .env and start the app again.",
    linear.isOn && linear.isDemo && "Demo mode: these tasks are invented.",
    calendar.isOn && calendar.isDemo && "Demo mode: this calendar is invented.",
  ].filter(Boolean);
  const problems = [linear.error, calendar.problem].filter(Boolean);

  return notes.length + problems.length > 0 ? (
    <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-2 text-xs text-[var(--text-muted)]">
      {notes.map((note) => (
        <p key={String(note)}>{note}</p>
      ))}
      {problems.map((problem) => (
        <p key={problem} role="alert" className="text-sm text-[var(--error)]">
          {problem}
        </p>
      ))}
    </div>
  ) : null;
};
