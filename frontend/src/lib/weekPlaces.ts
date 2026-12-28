import type { CalendarEvent, LinearTask } from "@/lib/api";
import type { Card, Column } from "@/lib/kanban";
import type { Load } from "@/lib/plan";

/** A day, Late or No date, with all that is in it. A row and a column of the week show
 * the same, so both take this. */
export type WeekPlace = {
  /** "late", "none" or a day. */
  place: string;
  title: string;
  /** The title on the screen, shorter as the month is above the week. */
  shortTitle: string;
  isToday: boolean;
  /** Today on the browser's clock in Late, where each date is shown. Otherwise null. */
  lateToday: string | null;
  cards: { card: Card; column: Column }[];
  tasks: { task: LinearTask; column: Column }[];
  events: CalendarEvent[];
  /** The free and planned time of a day that is being planned. */
  load: Load | null;
  /** Why the card being dragged cannot be dropped here, or null if it can. */
  blocked: string | null;
  canDrag: boolean;
  isSearching: boolean;
  onOpenCard: (cardId: string) => void;
};
