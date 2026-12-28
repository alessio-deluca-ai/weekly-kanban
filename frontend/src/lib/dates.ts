/** The day on the clock of this browser, as YYYY-MM-DD. */
export const localDay = (time: Date) =>
  [
    time.getFullYear(),
    String(time.getMonth() + 1).padStart(2, "0"),
    String(time.getDate()).padStart(2, "0"),
  ].join("-");

/** Such as Europe/Rome. */
export const browserTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A YYYY-MM-DD day as text, such as Mon 28 Dec. */
export const shortDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  const time = new Date(year, month - 1, date);
  const part = (options: Intl.DateTimeFormatOptions) =>
    time.toLocaleDateString("en-GB", options);
  return `${part({ weekday: "short" })} ${part({ day: "numeric", month: "short" })}`;
};

/** The weekday of a YYYY-MM-DD day, such as Mon. */
export const weekday = (day: string) => shortDay(day).split(" ")[0];

/** A YYYY-MM-DD day as text, such as 28 Dec 2026. */
export const formatDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};
