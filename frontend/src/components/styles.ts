// The looks that more than one component shares.

/** Text is larger on a phone, as an iPhone zooms in on a field with less than 16px. */
const field =
  "min-h-[42px] min-w-0 rounded-lg border py-2 text-base text-[var(--text)] transition disabled:text-[var(--text-muted)] sm:min-h-[38px] sm:text-sm";
export const fieldClass = `${field} border-[var(--field-line)] bg-[var(--background)] px-3`;
/** The search box, which must not stand out. */
export const quietFieldClass = `${field} border-transparent bg-[var(--panel)] px-3 placeholder:text-[var(--text-muted)] hover:border-[var(--field-line)]`;
export const selectClass = `${field} menu w-full truncate border-[var(--field-line)] bg-[var(--panel)] pl-3 pr-8`;

const button = "rounded-lg border px-3 py-2 text-sm font-semibold transition";
export const mainButtonClass = `${button} border-transparent bg-[var(--accent)] text-[var(--on-accent)] hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]`;
/** The first of two buttons, where lime is already in use. */
export const strongButtonClass = `${button} border-transparent bg-[var(--hover)] text-[var(--text)] hover:brightness-125 disabled:text-[var(--text-muted)]`;
export const dangerButtonClass = `${button} border-transparent bg-[var(--error)] text-[var(--on-accent)] hover:brightness-110`;
export const greyButtonClass = `${button} border-transparent bg-[var(--card)] text-[var(--text)] hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]`;
export const outlineButtonClass = `${button} border-[var(--quiet-line)] text-[var(--text)] hover:bg-[var(--hover)] disabled:border-[var(--line)] disabled:text-[var(--text-muted)]`;
export const quietButtonClass = `${button} border-transparent text-[var(--text)] hover:bg-[var(--hover)] disabled:font-normal disabled:text-[var(--text-muted)] disabled:hover:bg-transparent`;
/** Only a word, as in the top bar. */
export const textButtonClass =
  "rounded-lg py-2 text-sm font-semibold text-[var(--text-soft)] transition hover:text-[var(--text)] disabled:font-normal disabled:text-[var(--text-muted)]";
export const dangerTextButtonClass = `${button} border-transparent text-[var(--error)] hover:bg-[var(--hover)]`;

/** Larger on a phone, for a finger. */
export const iconButtonClass =
  "rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--hover)] max-sm:p-3";
