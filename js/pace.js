// Decides which of the browser's frames to draw, so a chosen limit holds on any screen.
export function createPacer() {
  let due = 0;
  /** `cap` is frames per second; 0 means no limit. */
  return (now, cap) => {
    if (!cap) return true;
    if (now < due - 1) return false;
    // counting from when the frame was due, not when it came,
    // keeps the average right on 75 or 144 Hz screens
    due = Math.max(due + 1000 / cap, now);
    return true;
  };
}
