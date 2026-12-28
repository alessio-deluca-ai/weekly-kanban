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

/** The day some months before or after a YYYY-MM-DD day. */
const addMonths = (day: string, months: number) => {
  const [year, month, date] = day.split("-").map(Number);
  return localDay(new Date(year, month - 1 + months, date));
};

/** Such as 15 Jan, with the year only if it is more than 6 months away. */
export const briefDay = (day: string, today: string) => {
  const isNear = day >= addMonths(today, -6) && day <= addMonths(today, 6);
  return isNear ? formatDay(day).replace(/ \d+$/, "") : formatDay(day);
};
