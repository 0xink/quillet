// The renderer's bookkeeping, kept apart from WebGL so it can be tested.

// the simulation moves 60 times a second, whatever the screen's refresh rate
const TICK = 1 / 60;
// a little under a tick, so a frame that arrives a hair early still gets one
const TICK_DUE = 1 / 63;
// a stall is not followed by a burst
const MOST_OWED = 4 / 60;

/** Counts how many simulation ticks are due. */
export function createTicks() {
  let owed = 0;
  return {
    /** Call every frame with the milliseconds since the one before. */
    pass(gap) {
      owed = Math.min(owed + gap / 1000, MOST_OWED);
    },
    /** The ticks to run now. A 30 fps cap means two a frame, so things grow at the same speed. */
    take() {
      let ticks = 0;
      while (owed > TICK_DUE) {
        owed = Math.max(0, owed - TICK);
        ticks++;
      }
      return ticks;
    },
  };
}

// shares of full size, used when frames keep arriving late
const LEVELS = [1, 0.8, 0.64, 0.5];
const LATE_LIMIT = 20;
// on-time frames before trying a higher level: about two seconds at 60 fps
const FIRST_WAIT = 120;
const LONGEST_WAIT = FIRST_WAIT * 32;

/** Lowers the resolution when frames keep arriving late, and raises it again when they do not. */
export function createQuality() {
  let level = 0;
  let late = 0;
  let steady = 0;
  let wait = FIRST_WAIT;
  let climbing = false;

  function move(by) {
    level += by;
    late = 0;
    steady = 0;
    climbing = by < 0;
  }

  return {
    /** The share of full size to draw at. */
    share: () => LEVELS[level],

    /** Call when a new program is loaded. */
    reset() {
      move(-level);
      wait = FIRST_WAIT;
      climbing = false;
    },

    /** `gap` is the milliseconds since the last frame, `expected` what the frame rate calls for. */
    frame(gap, expected) {
      // long gaps are a hidden tab, not a slow program
      if (gap >= 200) return;
      // one odd frame only sets the other count back by one: a 75 Hz screen capped at 60 fps
      // has a late frame now and then for ever, and still has to recover
      const change = gap > expected * 1.35 ? 1 : -1;
      late = Math.max(0, late + change);
      steady = Math.max(0, steady - change);

      if (late > LATE_LIMIT && level < LEVELS.length - 1) {
        // the higher level was too much, so wait longer before trying it again
        if (climbing) wait = Math.min(wait * 2, LONGEST_WAIT);
        move(1);
      } else if (steady >= wait && level > 0) {
        move(-1);
      } else if (steady >= wait) {
        wait = FIRST_WAIT;
        climbing = false;
      }
    },
  };
}
