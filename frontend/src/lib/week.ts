/** Days are YYYY-MM-DD text. The sums use UTC, where every day has 24 hours. */
export const addDays = (day: string, count: number) => {
  const time = new Date(`${day}T00:00:00Z`);
  time.setUTCDate(time.getUTCDate() + count);
  return time.toISOString().slice(0, 10);
};

/** The Monday of the week that a day is in. */
export const mondayOf = (day: string) => {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
};

export const weekDays = (monday: string) =>
  Array.from({ length: 7 }, (_, index) => addDays(monday, index));

export const LATE = "late";
export const NO_DATE = "none";

/** The week column for a card: Late, No date or its day. Null if it is in none.
 *
 * Finished cards, in the last board column, are only shown on their day. */
export const weekPlace = (
  dueDate: string | null | undefined,
  isFinished: boolean,
  today: string
) => {
  if (isFinished) {
    return dueDate ?? null;
  }
  if (!dueDate) {
    return NO_DATE;
  }
  return dueDate < today ? LATE : dueDate;
};

/** Why a card cannot be dropped on a week column, or null if it can. */
export const whyBlocked = (place: string, isFinished: boolean) => {
  if (place === LATE) {
    return "Not allowed: pick a day";
  }
  return place === NO_DATE && isFinished
    ? "Not allowed: a finished card needs its date to stay in this view"
    : null;
};
