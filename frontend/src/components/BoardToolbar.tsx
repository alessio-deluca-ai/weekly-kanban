import { RefreshIcon } from "@/components/icons";
import { SearchBox } from "@/components/SearchBox";
import { iconButtonClass, outlineButtonClass, textButtonClass } from "@/components/styles";
import type { useCalendar } from "@/lib/useCalendar";
import type { useLinearTasks } from "@/lib/useLinearTasks";

type BoardToolbarProps = {
  search: string;
  onSearch: (search: string) => void;
  linear: ReturnType<typeof useLinearTasks>;
  calendar: ReturnType<typeof useCalendar>;
  /** Whether the switches must stay as they are. */
  isLocked: boolean;
  /** What can be undone, or null if there is nothing. */
  undoName: string | null;
  onUndo: () => void;
};

type SwitchProps = {
  label: string;
  /** What is read aloud, if it is more than the label. */
  name?: string;
  source: { isSetUp: boolean | null; isOn: boolean; setIsOn: (isOn: boolean) => void };
  isLocked: boolean;
};

/** A word with a tick if it is on. The tick keeps its place, so nothing moves. */
const Switch = ({ label, name = label, source, isLocked }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    tabIndex={0}
    aria-checked={source.isOn}
    aria-label={name}
    title={`${name}: ${source.isOn ? "on" : "off"}`}
    disabled={!source.isSetUp || isLocked}
    onClick={() => source.setIsOn(!source.isOn)}
    className={textButtonClass}
  >
    {label}{" "}
    <span aria-hidden className={source.isOn ? undefined : "invisible"}>
      ✓
    </span>
  </button>
);

/** The latest of the times that Linear and the calendar were loaded. */
const lastUpdate = ({ linear, calendar }: Pick<BoardToolbarProps, "linear" | "calendar">) =>
  [linear.isOn && linear.updatedAt, calendar.isOn && calendar.updatedAt]
    .filter((time) => time instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())
    .at(0);

/** Undo, what comes from Linear and the calendar, and the search. */
export const BoardToolbar = ({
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
      {undoName ? (
        <button
          type="button"
          tabIndex={0}
          onClick={onUndo}
          title={`Bring the board back to how it was before the ${undoName}`}
          className={outlineButtonClass}
        >
          Undo {undoName}
        </button>
      ) : null}
      <Switch label="Linear" name="Linear tasks" source={linear} isLocked={isLocked} />
      <Switch label="Calendar" source={calendar} isLocked={isLocked} />
      <SearchBox search={search} onSearch={onSearch} />
      {linear.isOn || calendar.isOn ? (
        <button
          type="button"
          tabIndex={0}
          onClick={refresh}
          disabled={linear.isLoading || isLocked}
          aria-label="Refresh"
          title={
            updatedAt
              ? `Refresh. Last update: ${updatedAt.toLocaleTimeString("en-GB")}`
              : "Refresh"
          }
          className={`${iconButtonClass} -mx-2 hover:text-[var(--text)] disabled:opacity-50`}
        >
          <RefreshIcon />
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
    <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-2 text-xs text-[var(--text-muted)] sm:px-8">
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
