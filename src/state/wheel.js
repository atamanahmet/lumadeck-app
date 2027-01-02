const quiet = 500;

/**
 * Whether a box has more than it shows, wherever it is scrolled to. A pixel of
 * rounding does not count.
 */
export const hasScroll = ({ clientHeight, scrollHeight }) => scrollHeight > clientHeight + 1;

/**
 * Tells for each wheel event whether it may turn the volume. After an event that
 * was used elsewhere, the wheel has to rest first.
 */
export function createWheelGesture() {
  let last = -Infinity;
  let taken = false;
  return (time, used) => {
    taken = used || (taken && time - last < quiet);
    last = time;
    return !taken;
  };
}

/**
 * The value some steps away, inside the limits.
 */
export const stepValue = (value, steps, { min, max, step }) => Math.min(max, Math.max(min, value + steps * step));
