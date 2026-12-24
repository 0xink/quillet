export const EXAMPLES = {
  rings: `# rings that breathe
ripple = sin(r * 26 - t * 3)
edge = smooth(1.1, 0.2, r)
smooth(-0.2, 0.2, ripple) * edge`,

  drift: `# slow clouds
big = noise(x * 2 + t * 0.2, y * 2)
small = noise(x * 7, y * 7 - t * 0.4)
smooth(0.35, 0.85, big * 0.7 + small * 0.3)`,

  petals: `# a flower that turns
petals = cos(a * 7 + t) * 0.18 + 0.6
smooth(0.02, 0, abs(r - petals)) + smooth(0.14, 0.12, r)`,

  tiles: `# checkerboard with a wave through it
size = 6 + sin(t + r * 3) * 1.5
(floor(x * size) + floor(y * size)) % 2`,

  orbit: `# two blobs that merge; move your pointer
one = length(x - cos(t) * 0.5, y - sin(t) * 0.5)
two = length(x - mx, y - my)
glow = 0.12 / one + 0.12 / two
smooth(0.55, 0.6, glow)`,

  tunnel: `# fall into the middle
depth = 0.4 / r + t
turn = a / tau * 12
stripes = (floor(depth * 4) + floor(turn)) % 2
stripes * smooth(0, 0.7, r)`,
};
