import { Fragment, type ReactNode } from "react";

/** A button or link over its whole card, which shows the focus ring instead of it. */
export const coverClass = "block w-full text-left outline-none! after:absolute after:inset-0";
export const ringClass =
  "relative outline-offset-2 outline-[var(--accent)] has-[:focus-visible]:outline-2";

type CardTextProps = {
  title: ReactNode;
  /** The grey line, without the parts that are empty. */
  parts: ReactNode[];
};

/** A title and one grey line, the same for the user's cards and for Linear tasks. */
export const CardText = ({ title, parts }: CardTextProps) => {
  const shown = parts.filter(Boolean);
  return (
    <>
      <h4 className="text-sm font-normal text-[var(--text)]">{title}</h4>
      {shown.length > 0 ? (
        <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
          {shown.map((part, index) => (
            <Fragment key={index}>
              {index > 0 ? " · " : null}
              {part}
            </Fragment>
          ))}
        </p>
      ) : null}
    </>
  );
};
