import { fieldClass, quietButtonClass } from "@/components/styles";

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
        className={fieldClass}
      />
    </label>
    {value ? (
      <button
        tabIndex={0}
        type="button"
        onClick={() => onChange("")}
        className={quietButtonClass}
      >
        Remove date
      </button>
    ) : null}
  </div>
);
