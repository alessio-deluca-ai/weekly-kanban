import type { FreeDay, Planned, Size } from "@/lib/api";

export const MINUTES: Record<Size, number> = { small: 30, medium: 60, large: 120 };

/** A proposal with what the user chose for it. */
export type Choice = {
  id: string;
  /** Null means "not this week". */
  day: string | null;
  size: Size;
  state: "open" | "accepted" | "refused";
};

/** The free and planned minutes of a day. */
export type Load = { free: number; planned: number };

/** The sums for each day, the proposals that go over the free time of their day, and
 * for each proposal what was already counted on its day.
 *
 * What already has a day counts first, then what was accepted, then the other proposals
 * in the order of the list. Refused ones do not count. */
export const planWeek = (days: FreeDay[], planned: Planned[], choices: Choice[]) => {
  const loads: Record<string, Load> = Object.fromEntries(
    days.map(({ day, minutes }) => [day, { free: minutes, planned: 0 }])
  );
  for (const { day, size } of planned) {
    loads[day].planned += MINUTES[size];
  }
  const tooFull = new Set<string>();
  const before: Record<string, number> = {};
  for (const state of ["accepted", "open"]) {
    for (const choice of choices) {
      if (choice.state !== state || choice.day === null) {
        continue;
      }
      const load = loads[choice.day];
      before[choice.id] = load.planned;
      load.planned += MINUTES[choice.size];
      if (load.planned > load.free) {
        tooFull.add(choice.id);
      }
    }
  }
  return { loads, tooFull, before };
};

/** The first of the days with room for a proposal that does not fit on its own day.
 *
 * All other proposals count, so moving it there makes no other one too big. */
export const findRoom = (
  days: string[],
  loads: Record<string, Load>,
  { day: ownDay, size }: Choice
) =>
  days.find(
    (day) => day !== ownDay && loads[day].planned + MINUTES[size] <= loads[day].free
  ) ?? null;

/** Such as 6 h 30 min, 45 min or 0 h. */
export const formatMinutes = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours || !rest ? `${hours} h` : "", rest ? `${rest} min` : ""]
    .filter(Boolean)
    .join(" ");
};
