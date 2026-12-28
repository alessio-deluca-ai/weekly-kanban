type DueDateFieldProps = {
  /** YYYY-MM-DD, or empty for no due date. */
  value: string;
  onChange: (value: string) => void;
};

export const DueDateField = ({ value, onChange }: DueDateFieldProps) => (
  <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
    <label className="flex min-w-0 flex-wrap items-center gap-2">
      Due date
      <input
        type="date"
        value={value}
        max="9999-12-31"
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text)] transition"
      />
    </label>
    {value ? (
      <button
        type="button"
        onClick={() => onChange("")}
        className="rounded-lg px-2 py-1 text-xs font-semibold transition hover:bg-[var(--hover)] hover:text-[var(--text)]"
      >
        Remove date
      </button>
    ) : null}
  </div>
);
