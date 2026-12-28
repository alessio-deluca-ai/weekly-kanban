import { RefreshIcon } from "@/components/icons";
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
  <label className="flex items-center gap-2 font-semibold text-[var(--text)]">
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4 text-sm text-[var(--text-muted)]">
      <div role="group" aria-label="View" className="flex rounded-lg bg-[var(--card)]">
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            disabled={isLocked}
            onClick={() => onView(value)}
            className={clsx(
              "rounded-lg px-3 py-2 font-semibold transition",
              view === value
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "text-[var(--text)] hover:bg-[var(--hover)]"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {undoName ? (
        <button
          type="button"
          onClick={onUndo}
          title={`Bring the board back to how it was before the ${undoName}`}
          className="rounded-lg border border-[var(--text-muted)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--hover)]"
        >
          Undo {undoName}
        </button>
      ) : null}
      <input
        type="search"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        aria-label="Search cards"
        placeholder="Search cards"
        className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--text)] transition sm:w-56"
      />
      <Switch label="Linear tasks" source={linear} isLocked={isLocked} />
      {linear.isSetUp === false ? (
        <p>
          To turn them on, add LINEAR_API_KEY to .env and start the app again.
        </p>
      ) : null}
      <Switch label="Calendar" source={calendar} isLocked={isLocked} />
      {calendar.isSetUp === false ? (
        <p>
          To turn it on, add GOOGLE_CALENDAR_ICS_URL to .env and start the app again.
        </p>
      ) : null}
      {linear.isOn || calendar.isOn ? (
        <>
          <button
            type="button"
            onClick={refresh}
            disabled={linear.isLoading || isLocked}
            className="flex items-center gap-2 rounded-lg bg-[var(--card)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]"
          >
            <RefreshIcon />
            Refresh
          </button>
          {updatedAt ? (
            <p>Last update: {updatedAt.toLocaleTimeString("en-GB")}</p>
          ) : null}
          {linear.isOn && linear.isDemo ? (
            <p>Demo mode: these tasks are invented.</p>
          ) : null}
          {calendar.isOn && calendar.isDemo ? (
            <p>Demo mode: this calendar is invented.</p>
          ) : null}
        </>
      ) : null}
      {[linear.error, calendar.problem].filter(Boolean).map((message) => (
        <p key={message} role="alert" className="font-medium text-[var(--error)]">
          {message}
        </p>
      ))}
    </div>
  );
};
