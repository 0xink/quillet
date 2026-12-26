// The first one is what a new visitor sees. Short on purpose: each should be readable in one go.
export const EXAMPLES = {
  marble: `# noise, bent by more noise
wx = noise(x * 2 + t * 0.15, y * 2)
wy = noise(x * 2 + 5, y * 2 - t * 0.1)
f = noise(x * 3 + wx * 4, y * 3 + wy * 4)
veins = (1 - abs(sin(f * 16)))^6
smooth(0.2, 0.8, f) * 0.6 + veins * 0.7`,

  cells: `# move your pointer to plant cells. Restart clears them.
used = past(0, 0)
cell = past2(0, 0)
spread = (past(1, 0) + past(-1, 0) + past(0, 1) + past(0, -1)) / 4 - used
spread2 = (past2(1, 0) + past2(-1, 0) + past2(0, 1) + past2(0, -1)) / 4 - cell
meal = (1 - used) * cell^2
keep = used + 0.8 * spread + meal - 0.035 * used
grown = cell + 0.4 * spread2 + meal - (0.035 + 0.06) * cell
pointer = step(length(x - mx, y - my), 0.05) * step(0.000001, abs(mx) + abs(my))
seed = pointer
keep2 = max(grown, seed * 0.5)
smooth(0.05, 0.2, keep2) * 0.6 + smooth(0.2, 0.4, keep2) * 0.4`,

  mitosis: `# one cell, which splits and keeps splitting. Your pointer adds more.
used = past(0, 0)
cell = past2(0, 0)
spread = (past(1, 0) + past(-1, 0) + past(0, 1) + past(0, -1)) / 4 - used
spread2 = (past2(1, 0) + past2(-1, 0) + past2(0, 1) + past2(0, -1)) / 4 - cell
meal = (1 - used) * cell^2
keep = used + 0.8 * spread + meal - 0.026 * used
grown = cell + 0.4 * spread2 + meal - (0.026 + 0.06) * cell
pointer = step(length(x - mx, y - my), 0.05) * step(0.000001, abs(mx) + abs(my))
spot = length(x / 1.4, y)
start = step(spot, 0.07) * step(t, 0.08)
keep = max(keep, start * 0.5)
seed = max(start, pointer)
keep2 = max(grown, seed * 0.5)
smooth(0.05, 0.2, keep2) * 0.6 + smooth(0.2, 0.4, keep2) * 0.4`,

  gyroid: `# a spinning gyroid ball, ray marched
c = cos(t * 0.4)
s = sin(t * 0.4)
far = 0
repeat 40
  z = far - 1.5
  px = x * 1.5 * c - (y * 0.75 + z * 0.87) * s
  py = y * 1.3 - z * 0.5
  pz = x * 1.5 * s + (y * 0.75 + z * 0.87) * c
  g = sin(7*px) * cos(7*py) + sin(7*py) * cos(7*pz) + sin(7*pz) * cos(7*px)
  d = max((abs(g) - 0.4) / 11, length(length(px, py), pz) - 1.3)
  far = far + d
end
# nudge the point towards the light: if the wall thins out, it faces the light
qx = px - 0.03
qy = py + 0.04
near = sin(7*qx) * cos(7*qy) + sin(7*qy) * cos(7*pz) + sin(7*pz) * cos(7*qx)
lit = clamp(0.5 + (abs(g) - abs(near)) * 2, 0, 1)
step(d, 0.01) * (0.15 + lit * 0.85) * (1.25 - far * 0.5)`,

  julia: `# a Julia set: z -> z^2 + c
zx = x * 1.4
zy = y * 1.4
n = 0
repeat 40
  inside = step(zx^2 + zy^2, 4)
  n = n + inside
  next = zx^2 - zy^2 + 0.79 * cos(t * 0.15 + 2.2)
  zy = mix(zy, 2 * zx * zy + 0.79 * sin(t * 0.15 + 2.2), inside)
  zx = mix(zx, next, inside)
end
(n / 40)^0.8 * step(n, 39.5)`,

  array: `# 12 antennas, each a little later than the last, steer a beam
wave = 0
repeat 12
  ex = (i - 5.5) * 0.12
  wave = wave + cos(30 * (length(x - ex, y + 0.9) - ex * sin(t * 0.6)) - t * 8)
end
(wave / 12)^2 * 3`,

  mandelbrot: `# into the Mandelbrot set and back
zoom = exp(-2.4 * (1 - cos(t * 0.25))) * 1.3
zx = 0
zy = 0
n = 0
repeat 64
  inside = step(zx^2 + zy^2, 4)
  n = n + inside
  next = zx^2 - zy^2 - 0.7436 + x * zoom
  zy = mix(zy, 2 * zx * zy + 0.1318 + y * zoom, inside)
  zx = mix(zx, next, inside)
end
step(n, 63.5) * (0.5 - 0.5 * cos(n * 0.25 - t))`,
};
