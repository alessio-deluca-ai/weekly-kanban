import clsx from "clsx";
import { CloseIcon } from "@/components/icons";
import type { Planned, Proposal, Size } from "@/lib/api";
import { formatDay, shortDay, weekday } from "@/lib/dates";
import type { BoardData } from "@/lib/kanban";
import { formatMinutes, MINUTES, type Choice, type Load } from "@/lib/plan";
import type { usePlan } from "@/lib/usePlan";

type PlanPanelProps = {
  plan: ReturnType<typeof usePlan>;
  board: BoardData;
  today: string;
};

const NOT_THIS_WEEK = "Not this week";
const SIZES: [Size, string][] = [
  ["small", "Small, 30 min"],
  ["medium", "Medium, 1 h"],
  ["large", "Large, 2 h"],
];

const fieldClass =
  "w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-sm text-[var(--text)] disabled:text-[var(--text-muted)]";
const buttonClass =
  "rounded-lg border border-[var(--text-muted)] px-3 py-1.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--hover)] disabled:border-[var(--line)] disabled:text-[var(--text-muted)]";
const mainButtonClass =
  "rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)] transition hover:brightness-110 disabled:bg-[var(--hover)] disabled:text-[var(--text-muted)]";

type SizeSelectProps = { title: string; size: Size; onSize: (size: Size) => void };

const SizeSelect = ({ title, size, onSize }: SizeSelectProps) => (
  <select
    aria-label={`Size of ${title}`}
    value={size}
    onChange={(event) => onSize(event.target.value as Size)}
    className={fieldClass}
  >
    {SIZES.map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </select>
);

/** The app's own numbers, such as "Thu: 4 h free, this takes 1 h". */
const describeTime = ({ day, size }: Choice, load: Load | null, before: number) => {
  const takes = `takes ${formatMinutes(MINUTES[size])}`;
  if (!day || !load) {
    return `This ${takes}`;
  }
  const others = before > 0 ? `${formatMinutes(before)} already planned, ` : "";
  return `${weekday(day)}: ${formatMinutes(load.free)} free, ${others}this ${takes}`;
};

type ProposalRowProps = {
  proposal: Proposal;
  choice: Choice;
  title: string;
  /** The date the card had, if it is late. */
  lateSince: string | undefined;
  days: string[];
  /** The sums of the chosen day, and what was counted on it before this card. */
  load: Load | null;
  before: number;
  isTooFull: boolean;
  /** The first day with room, or null if there is none. */
  dayWithRoom: string | null;
  isAccepting: boolean;
  onChange: (fields: { day?: string | null; size?: Size; isRefused?: boolean }) => void;
  onAccept: (day: string) => void;
};

const ProposalRow = ({
  proposal,
  choice,
  title,
  lateSince,
  days,
  load,
  before,
  isTooFull,
  dayWithRoom,
  isAccepting,
  onChange,
  onAccept,
}: ProposalRowProps) => {
  const { day, size, state } = choice;
  const isRefused = state === "refused";
  return (
    <li
      data-testid={`proposal-${proposal.cardId}`}
      className="flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3"
    >
      <div>
        <h4 className="break-words font-display text-sm font-semibold text-[var(--text)]">
          {title}
        </h4>
        {lateSince ? (
          <p className="text-xs font-semibold text-[var(--error)]">
            Late: {formatDay(lateSince)}
          </p>
        ) : null}
      </div>
      <p className="break-words text-sm text-[var(--text-muted)]">
        <span className="font-semibold text-[var(--text)]">
          {proposal.day ? shortDay(proposal.day) : NOT_THIS_WEEK}
          {proposal.reason ? ":" : ""}
        </span>{" "}
        {proposal.reason}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label={`Day for ${title}`}
          value={day ?? ""}
          disabled={state !== "open" || isAccepting}
          onChange={(event) => onChange({ day: event.target.value || null })}
          className={fieldClass}
        >
          {days.map((value) => (
            <option key={value} value={value}>
              {shortDay(value)}
            </option>
          ))}
          <option value="">{NOT_THIS_WEEK}</option>
        </select>
        <SizeSelect title={title} size={size} onSize={(next) => onChange({ size: next })} />
      </div>
      {isRefused ? null : (
        <p className="text-sm text-[var(--text)]">{describeTime(choice, load, before)}</p>
      )}
      {isTooFull && day ? (
        <p className="text-sm font-semibold text-[var(--error)]">
          Doesn&apos;t fit: {shortDay(day)} is too full
        </p>
      ) : null}
      {isTooFull && state === "open" ? (
        dayWithRoom ? (
          <button
            type="button"
            disabled={isAccepting}
            onClick={() => onChange({ day: dayWithRoom })}
            className={clsx(buttonClass, "self-start")}
          >
            Use {weekday(dayWithRoom)}
          </button>
        ) : (
          <p className="text-sm font-semibold text-[var(--error)]">No room left this week</p>
        )
      ) : null}
      {state === "accepted" && day ? (
        <p className="text-sm font-semibold text-[var(--text)]">Accepted: {shortDay(day)}</p>
      ) : (
        <div className="flex gap-2">
          {day ? (
            <button
              type="button"
              disabled={isRefused || isAccepting}
              onClick={() => onAccept(day)}
              className={mainButtonClass}
            >
              Accept
            </button>
          ) : null}
          <button
            type="button"
            aria-pressed={isRefused}
            disabled={isAccepting}
            onClick={() => onChange({ isRefused: !isRefused })}
            className={buttonClass}
          >
            {isRefused ? "Refused" : "Refuse"}
          </button>
        </div>
      )}
    </li>
  );
};

type PlannedRowProps = { item: Planned; onSize: (size: Size) => void };

const PlannedRow = ({ item, onSize }: PlannedRowProps) => (
  <li
    data-testid={`planned-${item.id}`}
    className="flex flex-col gap-2 rounded-xl border border-[var(--line)] p-3"
  >
    <p className="break-words text-sm text-[var(--text)]">
      <span className="font-semibold">{shortDay(item.day)}:</span> {item.title}
      {item.isLinear ? (
        <span className="text-[var(--text-muted)]"> (Linear {item.id})</span>
      ) : null}
    </p>
    <SizeSelect title={item.title} size={item.size} onSize={onSize} />
  </li>
);

const WHY = { off: "switched off", unreadable: "not readable now" };

/** The proposals of the AI for a week, in place of the chat. */
export const PlanPanel = ({ plan, board, today }: PlanPanelProps) => {
  const { step, list } = plan;
  return (
    <aside
      aria-label="Plan my week"
      className="fixed inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[var(--line)] bg-[var(--panel)] shadow-[var(--shadow)] sm:w-[320px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Plan my week
        </h2>
        <button
          type="button"
          onClick={plan.close}
          disabled={plan.isAsking || plan.isAccepting}
          aria-label="Close the plan"
          title="Close"
          className="rounded-lg p-2.5 text-[var(--text-muted)] transition hover:bg-[var(--hover)] hover:text-[var(--text)]"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 text-sm leading-6 text-[var(--text-muted)]">
        {step.name === "asking" ? <p role="status">The AI is planning your week...</p> : null}
        {step.name === "message" ? (
          <p
            role={step.isError ? "alert" : "status"}
            className={clsx(step.isError && "font-medium text-[var(--error)]")}
          >
            {step.text}
          </p>
        ) : null}
        {step.name === "problems" ? (
          <>
            <div role="alert" className="font-medium text-[var(--error)]">
              {step.problems.linear ? (
                <p>Your Linear tasks cannot be read. {step.problems.linear}</p>
              ) : null}
              {step.problems.calendar ? (
                <p>Your calendar cannot be read. {step.problems.calendar}</p>
              ) : null}
            </div>
            <p>The AI was not asked yet. Without this, the sums leave something out.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={plan.goOnWithout} className={buttonClass}>
                Go on without it
              </button>
              <button type="button" onClick={plan.close} className={buttonClass}>
                Stop
              </button>
            </div>
          </>
        ) : null}
        {list ? (
          <>
            {list.without.linear ? (
              <p className="font-medium text-[var(--text)]">
                Planned without your Linear tasks: {WHY[list.without.linear]}.
              </p>
            ) : null}
            {list.without.calendar ? (
              <p className="font-medium text-[var(--text)]">
                Planned without your calendar: {WHY[list.without.calendar]}.
              </p>
            ) : null}
            <p>
              Only Accept changes your board, one date at a time. The board is locked while
              this list is open.
            </p>
            {/* On a phone the list covers the week, where these are too. */}
            <ul aria-label="Free and planned hours" className="sm:hidden">
              {list.days.map(({ day }) => (
                <li key={day}>
                  {shortDay(day)}: free {formatMinutes(list.loads[day].free)}, planned{" "}
                  {formatMinutes(list.loads[day].planned)}
                </li>
              ))}
            </ul>
            <ul aria-label="Proposals" className="flex flex-col gap-3">
              {list.proposals.map((proposal, index) => {
                const { cardId } = proposal;
                const choice = list.choices[index];
                const card = board.cards[cardId];
                const isLate = card?.dueDate !== undefined && card.dueDate < today;
                return card ? (
                  <ProposalRow
                    key={cardId}
                    proposal={proposal}
                    choice={choice}
                    title={card.title}
                    lateSince={isLate ? card.dueDate : undefined}
                    days={list.days.map(({ day }) => day)}
                    load={choice.day ? list.loads[choice.day] : null}
                    before={list.before[cardId] ?? 0}
                    isTooFull={list.tooFull.has(cardId)}
                    dayWithRoom={list.roomFor(choice)}
                    isAccepting={plan.isAccepting}
                    onChange={(fields) => plan.change(cardId, fields)}
                    onAccept={(day) => plan.accept(cardId, day)}
                  />
                ) : null;
              })}
            </ul>
            {list.planned.length > 0 ? (
              <>
                <h3 className="font-display font-semibold text-[var(--text)]">
                  Already in this week
                </h3>
                <ul aria-label="Already in this week" className="flex flex-col gap-3">
                  {list.planned.map((item) => (
                    <PlannedRow
                      key={item.id}
                      item={item}
                      onSize={(size) => plan.change(item.id, { size })}
                    />
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  );
};
