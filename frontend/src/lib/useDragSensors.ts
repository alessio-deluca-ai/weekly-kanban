import { MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

/** How a drag starts, the same on the board and in the week. */
export const useDragSensors = () =>
  useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    // A short press starts a drag, so a swipe still scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    })
  );
