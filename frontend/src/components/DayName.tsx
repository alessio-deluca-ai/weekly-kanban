import clsx from "clsx";
import { formatMinutes, type Load } from "@/lib/plan";

const DayLoad = ({ load }: { load: Load }) => (
  <dl
    className={clsx(
      "grid grid-cols-[auto_1fr] gap-x-1 whitespace-nowrap text-xs",
      load.planned > load.free
        ? "font-semibold text-[var(--error)]"
        : "text-[var(--text-muted)]"
    )}
  >
    <dt>Free</dt>
    <dd>{formatMinutes(load.free)}</dd>
    <dt>Planned</dt>
    <dd>{formatMinutes(load.planned)}</dd>
  </dl>
);

type DayNameProps = { name: string; isToday: boolean; load: Load | null };

/** The name of a day, in lime if it is today, with its hours while it is planned. */
export const DayName = ({ name, isToday, load }: DayNameProps) => (
  <>
    <h3
      className={clsx(
        "whitespace-nowrap text-sm font-semibold",
        isToday ? "text-[var(--accent)]" : "text-[var(--text)]"
      )}
    >
      {name}
      {isToday ? (
        <>
          {" "}
          &middot; <span>today</span>
        </>
      ) : null}
    </h3>
    {load ? <DayLoad load={load} /> : null}
  </>
);
