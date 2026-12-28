import { useState } from "react";

type ColumnTitleProps = {
  title: string;
  onRename: (title: string) => void;
};

/** The name of a column, as wide as its text. */
export const ColumnTitle = ({ title, onRename }: ColumnTitleProps) => {
  const [draft, setDraft] = useState(title);

  const handleBlur = () => {
    const next = draft.trim();
    if (next && next !== title) {
      onRename(next);
    } else {
      setDraft(title);
    }
  };

  return (
    // The hidden copy of the text gives the field its width.
    <span
      data-text={draft}
      className="-ml-1 inline-grid min-w-0 grid-cols-[minmax(24px,auto)] text-base font-semibold after:invisible after:col-start-1 after:row-start-1 after:overflow-hidden after:whitespace-pre after:px-1 after:content-[attr(data-text)] sm:text-sm"
    >
      <input
        value={draft}
        size={1}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        className="col-start-1 row-start-1 w-full min-w-0 rounded-lg bg-transparent px-1 text-[var(--text)] transition hover:bg-[var(--hover)]"
        aria-label="Column title"
      />
    </span>
  );
};
