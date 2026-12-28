/** What a dropped card does: nothing if the user asked for less motion, else the default.
 *
 * dnd-kit moves it with JavaScript, which the rule in globals.css does not stop. */
export const dropAnimation = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? null : undefined;
