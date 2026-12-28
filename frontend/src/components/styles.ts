// The looks that more than one component shares.

/** Text is larger on a phone, as an iPhone zooms in on a field with less than 16px. */
const field =
  "min-w-0 rounded-lg border border-[var(--field-line)] py-2 text-base text-[var(--text)] transition disabled:text-[var(--text-muted)] sm:text-sm";
export const fieldClass = `${field} bg-[var(--background)] px-3`;
export const selectClass = `${field} w-full bg-[var(--panel)] px-2`;

const button = "rounded-lg border px-3 py-2 text-sm font-semibold transition";
export const mainButtonClass = `${button} border-transparent bg-[var(--accent)] text-[var(--on-accent)] hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]`;
export const dangerButtonClass = `${button} border-transparent bg-[var(--error)] text-[var(--on-accent)] hover:brightness-110`;
export const greyButtonClass = `${button} border-transparent bg-[var(--card)] text-[var(--text)] hover:bg-[var(--hover)] disabled:text-[var(--text-muted)]`;
export const outlineButtonClass = `${button} border-[var(--text-muted)] text-[var(--text)] hover:bg-[var(--hover)] disabled:border-[var(--line)] disabled:text-[var(--text-muted)]`;
export const quietButtonClass = `${button} border-transparent text-[var(--text)] hover:bg-[var(--hover)]`;

/** Larger on a phone, for a finger. */
export const iconButtonClass =
  "rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--hover)] max-sm:p-3";
