import { Fragment, type ReactNode } from "react";

/** A button or link over its whole card, which shows the focus ring instead of it. */
export const coverClass = "block w-full text-left outline-none! after:absolute after:inset-0";
export const ringClass =
  "relative outline-offset-2 outline-[var(--accent)] has-[:focus-visible]:outline-2";

type CardTextProps = {
  title: ReactNode;
  /** The details of the user's own card, of which one line is shown. */
  details?: string;
  /** The grey line, without the parts that are empty. */
  parts: ReactNode[];
};

/** The start of the details in one line. It is lighter than the grey line with the date.
 * Line breaks in it are shown as spaces. */
export const previewClass = "truncate text-xs text-[var(--text-soft)]";

/** A title, a preview of the details and one grey line. A Linear task has no preview. */
export const CardText = ({ title, details, parts }: CardTextProps) => {
  const shown = parts.filter(Boolean);
  return (
    <>
      <h4 className="text-sm font-normal text-[var(--text)]">{title}</h4>
      {details?.trim() ? (
        <p data-testid="preview" className={`mt-1 ${previewClass}`}>
          {details}
        </p>
      ) : null}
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
