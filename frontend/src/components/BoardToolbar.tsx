import { RefreshIcon } from "@/components/icons";
import type { useLinearTasks } from "@/lib/useLinearTasks";

type BoardToolbarProps = {
  search: string;
  onSearch: (search: string) => void;
  linear: ReturnType<typeof useLinearTasks>;
};

/** The search box, and the switch, refresh button and messages for the Linear tasks. */
export const BoardToolbar = ({ search, onSearch, linear }: BoardToolbarProps) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4 text-sm text-[var(--text-muted)]">
    <input
      type="search"
      value={search}
      onChange={(event) => onSearch(event.target.value)}
      aria-label="Search cards"
      placeholder="Search cards"
      className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--text)] transition sm:w-56"
    />
    <label className="flex items-center gap-2 font-semibold text-[var(--text)]">
      <input
        type="checkbox"
        role="switch"
        checked={linear.isOn}
        disabled={!linear.isSetUp}
        onChange={(event) => linear.setIsOn(event.target.checked)}
        className="h-4 w-4 accent-[var(--accent)]"
      />
      Linear tasks
    </label>
    {linear.isSetUp === false ? (
      <p>
        To turn them on, add LINEAR_API_KEY to .env and start the app again.
      </p>
    ) : null}
    {linear.isOn ? (
      <>
        <button
          type="button"
          onClick={() => void linear.refresh()}
          disabled={linear.isLoading}
          className="flex items-center gap-2 rounded-lg bg-[var(--card)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]"
        >
          <RefreshIcon />
          Refresh
        </button>
        {linear.updatedAt ? (
          <p>Last update: {linear.updatedAt.toLocaleTimeString("en-GB")}</p>
        ) : null}
        {linear.isDemo ? <p>Demo mode: these tasks are invented.</p> : null}
      </>
    ) : null}
    {linear.error ? (
      <p role="alert" className="font-medium text-[var(--error)]">
        {linear.error}
      </p>
    ) : null}
  </div>
);
