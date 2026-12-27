// The simulation's own small grid. The height is fixed, and the width follows the picture's shape.
export const ROWS = 180;

export const columnsFor = (width, height) => Math.round((ROWS * width) / height);

/** Which columns two grids share when both are centred, and where they start in each. */
export function overlap(before, after) {
  const shared = Math.min(before, after);
  return { shared, from: (before - shared) >> 1, to: (after - shared) >> 1 };
}
