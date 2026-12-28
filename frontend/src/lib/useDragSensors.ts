import { flushSync } from "react-dom";
import {
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type MouseSensorOptions,
  type SensorProps,
  type TouchSensorOptions,
} from "@dnd-kit/core";
import { getEventCoordinates } from "@dnd-kit/utilities";

/**
 * dnd-kit works out the drop target while React draws, and on release uses the last one
 * drawn. So each movement is drawn at once, and the release counts as a last movement.
 */
const drawnAtOnce = <Options,>(props: SensorProps<Options>): SensorProps<Options> => {
  const move: typeof props.onMove = (point) => flushSync(() => props.onMove(point));
  const release = (event: Event) => {
    const point = getEventCoordinates(event);
    if (point) {
      move(point);
    }
  };
  // Before the listeners of dnd-kit, which are on the document or on the card.
  const endName = props.event.type === "touchstart" ? "touchend" : "mouseup";
  window.addEventListener(endName, release, { capture: true });
  const stop = () => window.removeEventListener(endName, release, { capture: true });
  return {
    ...props,
    onStart: (point) => flushSync(() => props.onStart(point)),
    onMove: move,
    onEnd: () => {
      stop();
      props.onEnd();
    },
    onCancel: () => {
      stop();
      props.onCancel();
    },
  };
};

class ExactMouseSensor extends MouseSensor {
  constructor(props: SensorProps<MouseSensorOptions>) {
    super(drawnAtOnce(props));
  }
}

class ExactTouchSensor extends TouchSensor {
  constructor(props: SensorProps<TouchSensorOptions>) {
    super(drawnAtOnce(props));
  }
}

/** What is under the pointer. The "over" of the event is one drawing behind. */
export const dropTarget = ({ collisions }: DragEndEvent) =>
  collisions?.[0]?.id as string | undefined;

/** How a drag starts, the same on the board and in the week. */
export const useDragSensors = () =>
  useSensors(
    useSensor(ExactMouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    // A short press starts a drag, so a swipe still scrolls the page.
    useSensor(ExactTouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    })
  );
