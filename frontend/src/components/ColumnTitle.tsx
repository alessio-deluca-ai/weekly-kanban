import { useState } from "react";

type ColumnTitleProps = {
  title: string;
  onRename: (title: string) => void;
};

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
    <input
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
      className="w-full min-w-0 rounded-md bg-transparent px-1 font-display text-base font-semibold text-[var(--navy-dark)] outline-none transition hover:bg-white/70 focus:bg-white"
      aria-label="Column title"
    />
  );
};
