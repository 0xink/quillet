// The first one is what a new visitor sees.
export const EXAMPLES = {
  cells: `# living chemistry (Gray-Scott). Move your pointer to plant
# cells, then watch them spread. Restart to clear them.
# keep = food used up, keep2 = the cells
food = 1 - past(0, 0)
cell = past2(0, 0)
# how much each differs from its neighbours, so it can spread
lf = -past(0, 0)
lc = -cell
repeat 4
  turn = i * tau / 4
  sx = floor(cos(turn) + 0.5)
  sy = floor(sin(turn) + 0.5)
  cornx = sx - sy
  corny = sx + sy
  lf = lf + 0.2 * past(sx, sy) + 0.05 * past(cornx, corny)
  lc = lc + 0.2 * past2(sx, sy) + 0.05 * past2(cornx, corny)
end
# the reaction: cells eat food to make more cells, then die off
meal = food * cell^2
feed = 0.035
death = 0.06
food = food - lf + feed * (1 - food) - meal
grown = cell + 0.5 * lc + meal - (feed + death) * cell
# nothing is planted until the pointer has moved (until then mx and my are exactly 0)
moved = step(0.000001, abs(mx) + abs(my))
seed = step(length(x - mx, y - my), 0.035) * moved
keep = clamp(1 - food, 0, 1)
keep2 = clamp(max(grown, seed * 0.5), 0, 1)
# draw membranes and nuclei
body = smooth(0.1, 0.2, keep2)
core = smooth(0.24, 0.36, keep2)
halo = smooth(0.0, 0.5, keep) * 0.12
halo + body * 0.55 + core * 0.45`,

  gyroid: `# a gyroid, sin x cos y + sin y cos z + sin z cos x = 0,
# cut to a ball and ray marched with its exact gradient
yaw = t * 0.35 + mx
tilt = 0.55 + my * 0.6
len = sqrt(x^2 + y^2 + 3.61)
vy = y / len
vz = 1.9 / len
dy = vy * cos(tilt) - vz * sin(tilt)
dz = vy * sin(tilt) + vz * cos(tilt)
dx = x / len * cos(yaw) - dz * sin(yaw)
dz = x / len * sin(yaw) + dz * cos(yaw)
ox = 3.4 * cos(tilt) * sin(yaw)
oy = 3.4 * sin(tilt)
oz = -3.4 * cos(tilt) * cos(yaw)
k = 6.5
far = 1.5
hit = 0
repeat 110
  px = ox + dx * far
  py = oy + dy * far
  pz = oz + dz * far
  g = sin(k*px)*cos(k*py) + sin(k*py)*cos(k*pz) + sin(k*pz)*cos(k*px)
  wall = (abs(g) - 0.35) / (k * 1.6)
  ball = sqrt(px^2 + py^2 + pz^2) - 1.25
  d = max(wall, ball)
  hit = max(hit, step(d, 0.0015))
  far = far + d * (1 - hit)
end
# surface normal: the ball where it cuts, the gyroid elsewhere
cut = step(wall, ball)
side = step(0, g) * 2 - 1
gx = side * (cos(k*px)*cos(k*py) - sin(k*pz)*sin(k*px))
gy = side * (cos(k*py)*cos(k*pz) - sin(k*px)*sin(k*py))
gz = side * (cos(k*pz)*cos(k*px) - sin(k*py)*sin(k*pz))
nx = mix(gx, px, cut)
ny = mix(gy, py, cut)
nz = mix(gz, pz, cut)
n = sqrt(nx^2 + ny^2 + nz^2)
light = max(0, (nx*0.5 + ny*0.7 - nz*0.5) / n)
rim = (1 - abs(nx*dx + ny*dy + nz*dz) / n) ^ 3
depth = smooth(4.8, 2.2, far)
hit * (far < 6) * (0.05 + light * 0.85 + rim * 0.5) * depth`,

  airfoil: `# potential flow round a Joukowski airfoil.
# The Kutta condition sets the circulation that makes lift.
pitch = 0.17 + sin(t * 0.5) * 0.13 + my * 0.2
# screen to the airfoil's own frame
zx = (x * cos(pitch) - y * sin(pitch)) * 2.7
zy = (x * sin(pitch) + y * cos(pitch)) * 2.7
# inverse map: zeta = (z + sqrt(z-2) sqrt(z+2)) / 2
m1 = sqrt(length(zx - 2, zy))
a1 = atan(zy, zx - 2) / 2
m2 = sqrt(length(zx + 2, zy))
a2 = atan(zy, zx + 2) / 2
u = (zx + m1 * m2 * cos(a1 + a2)) / 2
v = (zy + m1 * m2 * sin(a1 + a2)) / 2
# move to the circle, then turn into the wind
qx = u + 0.11
qy = v - 0.09
rad = length(1.11, 0.09)
wx = qx * cos(pitch) + qy * sin(pitch)
wy = qy * cos(pitch) - qx * sin(pitch)
m = length(wx, wy)
lift = 2 * rad * sin(pitch + atan(0.09, 1.11))
psi = wy * (1 - rad^2 / m^2) + lift * log(m / rad)
phi = wx * (1 + rad^2 / m^2)
line = smooth(0.2, 0.04, abs(fract(psi * 5) - 0.5))
flow = 0.3 + 0.7 * (0.5 + 0.5 * sin(phi * 5 - t * 6)) ^ 3
body = smooth(rad + 0.012, rad - 0.004, length(qx, qy))
mix(line * flow, 1, body)`,

  julia: `# a Julia set, z -> z^2 + c, with smooth escape counts
turn = t * 0.15
cx = 0.7885 * cos(turn + 2.2)
cy = 0.7885 * sin(turn + 2.2)
zx = x * 1.35
zy = y * 1.35
n = 0
alive = 1
repeat 120
  nx = zx^2 - zy^2 + cx
  ny = 2 * zx * zy + cy
  zx = mix(zx, nx, alive)
  zy = mix(zy, ny, alive)
  n = n + alive
  alive = alive * step(zx^2 + zy^2, 256)
end
# fractional part of the count removes the banding
soft = n + 1 - log(log(max(zx^2 + zy^2, 2)) / 2) / log(2)
glow = (soft / 45) ^ 1.3
bands = 0.75 + 0.25 * sin(soft * 0.9 - t * 3)
(1 - alive) * glow * bands`,

  array: `# a phased array: 24 emitters, each delayed a little more
# than the last, which steers the beam without moving anything
steer = sin(t * 0.6) * 0.9 + mx
k = 42
re = 0
im = 0
repeat 24
  ex = (i - 11.5) * 0.072
  d = length(x - ex, y + 0.92)
  wave = k * d - k * ex * sin(steer) - t * 9
  re = re + cos(wave) / sqrt(d + 0.15)
  im = im + sin(wave) / sqrt(d + 0.15)
end
power = length(re, im) / 24
front = 0.5 + 0.5 * re / (length(re, im) + 0.001)
emitters = smooth(0.016, 0.01, length(fract(x / 0.072) * 0.072 - 0.036, y + 0.92)) * step(abs(x), 0.87)
beam = clamp((power * 2.4)^1.6, 0, 1)
beam * (0.12 + front^3) + emitters`,

  marble: `# noise warped by noise warped by noise, five octaves each
qx = 0
qy = 0
f = 0
size = 1.6
weight = 0.5
repeat 5
  qx = qx + weight * noise(x * size + t * 0.12, y * size)
  qy = qy + weight * noise(x * size + 5.2, y * size + 1.3 - t * 0.1)
  size = size * 2
  weight = weight * 0.5
end
size = 1.3
weight = 0.5
repeat 6
  f = f + weight * noise((x + qx * 2.4) * size, (y + qy * 2.4) * size + t * 0.05)
  size = size * 2.02
  weight = weight * 0.5
end
vein = 1 - abs(sin(f * 17))
smooth(0.25, 0.85, f) * 0.55 + vein^6 * 0.75`,

  mandelbrot: `# diving into the Mandelbrot set and back out
zoom = exp(-3.2 * (1 - cos(t * 0.22)))
cx = -0.743644 + x * zoom * 1.3
cy = 0.131826 + y * zoom * 1.3
zx = 0
zy = 0
n = 0
alive = 1
repeat 260
  nx = zx^2 - zy^2 + cx
  ny = 2 * zx * zy + cy
  zx = mix(zx, nx, alive)
  zy = mix(zy, ny, alive)
  n = n + alive
  alive = alive * step(zx^2 + zy^2, 256)
end
soft = n + 1 - log(log(max(zx^2 + zy^2, 2)) / 2) / log(2)
(1 - alive) * (0.5 - 0.5 * cos(log(soft + 1) * 7 - t))`,
};
