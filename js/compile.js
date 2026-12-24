// Turns a parsed program into a GLSL fragment shader. Every value is a number; the last line is brightness.
import { QuilletError } from './error.js';
import { parse } from './parser.js';

export const INPUTS = {
  x: ['p.x', 'across, -1 to 1'],
  y: ['p.y', 'up, -1 to 1'],
  r: ['length(p)', 'distance from the centre'],
  a: ['atan(p.y, p.x)', 'angle around the centre'],
  t: ['uTime', 'seconds'],
  mx: ['uMouse.x', 'pointer, across'],
  my: ['uMouse.y', 'pointer, up'],
  pi: ['3.14159265', 'half a turn'],
  tau: ['6.28318531', 'a full turn'],
};

// name: [number of inputs, GLSL name, what it does]
export const FUNCTIONS = {
  sin: [1, 'sin', 'wave'],
  cos: [1, 'cos', 'wave, a quarter turn ahead'],
  abs: [1, 'abs', 'drop the minus sign'],
  floor: [1, 'floor', 'round down'],
  fract: [1, 'fract', 'what is left after rounding down'],
  sqrt: [1, 'q_sqrt', 'square root, 0 below 0'],
  min: [2, 'min', 'the smaller one'],
  max: [2, 'max', 'the larger one'],
  step: [2, 'step', '0 below the edge, 1 above'],
  length: [2, 'q_length', 'distance to the point'],
  noise: [2, 'q_noise', 'smooth randomness'],
  smooth: [3, 'q_smooth', 'soft step between two edges'],
  mix: [3, 'mix', 'blend a to b'],
  clamp: [3, 'clamp', 'keep within two limits'],
};

// GLSL leaves some cases undefined, and graphics cards disagree about them. These pin them down.
const HELPERS = `
float q_sqrt(float v) { return sqrt(max(v, 0.0)); }
float q_length(float a, float b) { return length(vec2(a, b)); }
float q_mod(float a, float b) { return b == 0.0 ? 0.0 : mod(a, b); }
float q_div(float a, float b) { return b == 0.0 ? 0.0 : a / b; }
float q_pow(float a, float b) {
  if (b == 0.0) return 1.0;
  if (a > 0.0) return pow(a, b);
  if (a < 0.0 && fract(b) == 0.0) return (mod(b, 2.0) == 0.0 ? 1.0 : -1.0) * pow(-a, b);
  return 0.0;
}
float q_smooth(float from, float to, float v) {
  float k = from == to ? step(from, v) : clamp((v - from) / (to - from), 0.0, 1.0);
  return k * k * (3.0 - 2.0 * k);
}
float q_hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float q_noise(float x, float y) {
  vec2 c = floor(vec2(x, y)), f = fract(vec2(x, y));
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(q_hash(c), q_hash(c + vec2(1, 0)), f.x), mix(q_hash(c + vec2(0, 1)), q_hash(c + 1.0), f.x), f.y);
}`;

const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);

// how many typing slips turn one word into another (a swapped pair counts as one), for "did you mean"
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  d[0] = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
      if (a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function suggest(word, choices) {
  const [best] = choices.map((c) => [distance(word, c), c]).sort((p, q) => p[0] - q[0]);
  return best && best[0] <= Math.max(1, word.length / 3) ? `. Did you mean ${best[1]}?` : '';
}

function glslNumber({ value, line, col }) {
  if (!(value < 1e30)) throw new QuilletError('That number is too large', line, col);
  const text = String(value);
  return /[.e]/.test(text) ? text : `${text}.0`;
}

export function compile(source) {
  if (source.length > 4000) throw new QuilletError('Programs are limited to 4000 characters for now', 1, 1);
  const program = parse(source);
  // user names never reach GLSL: each becomes v0, v1, ... so they cannot collide with its keywords
  const variables = new Map();
  const body = [];

  function emit(node) {
    const fail = (message) => { throw new QuilletError(message, node.line, node.col); };
    switch (node.kind) {
      case 'number':
        return glslNumber(node);
      case 'negate':
        return `(-${emit(node.value)})`;
      case 'name': {
        if (variables.has(node.name)) return variables.get(node.name);
        if (has(INPUTS, node.name)) return INPUTS[node.name][0];
        if (has(FUNCTIONS, node.name)) fail(`${node.name} is a function, so it needs brackets`);
        return fail(`I don't know what "${node.name}" is${suggest(node.name, [...variables.keys(), ...Object.keys(INPUTS)])}`);
      }
      case 'call': {
        if (!has(FUNCTIONS, node.name)) fail(`There is no function called ${node.name}${suggest(node.name, Object.keys(FUNCTIONS))}`);
        const [count, glsl] = FUNCTIONS[node.name];
        if (node.args.length !== count) fail(`${node.name} takes ${count} input${count > 1 ? 's' : ''}, not ${node.args.length}`);
        return `${glsl}(${node.args.map(emit).join(', ')})`;
      }
      default: {
        const [left, right] = [emit(node.left), emit(node.right)];
        if (node.op === '^') return `q_pow(${left}, ${right})`;
        if (node.op === '/') return `q_div(${left}, ${right})`;
        if (node.op === '%') return `q_mod(${left}, ${right})`;
        if (node.op === '<') return `float(${left} < ${right})`;
        if (node.op === '>') return `float(${left} > ${right})`;
        return `(${left} ${node.op} ${right})`;
      }
    }
  }

  if (!program.length) throw new QuilletError('Write something to draw, such as: x', 1, 1);
  program.forEach((statement, i) => {
    const { name, value, line, col } = statement;
    const last = i === program.length - 1;
    if (!name) {
      if (!last) throw new QuilletError('Only the last line is drawn. Give this one a name, such as a = ...', line, col);
      body.push(`float picture = ${emit(value)};`);
      return;
    }
    if (has(INPUTS, name) || has(FUNCTIONS, name)) throw new QuilletError(`${name} is built in, so pick another name`, line, col);
    const code = emit(value); // before declaring, so "a = a + 1" needs an earlier a
    const known = variables.get(name);
    if (known) body.push(`${known} = ${code};`);
    else {
      variables.set(name, `v${variables.size}`);
      body.push(`float ${variables.get(name)} = ${code};`);
    }
    if (last) body.push(`float picture = ${variables.get(name)};`);
  });

  return `#version 300 es
precision highp float;
uniform vec2 uSize, uMouse;
uniform float uTime, uPaper;
out vec4 colour;
${HELPERS}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uSize) / min(uSize.x, uSize.y);
  ${body.join('\n  ')}
  float ink = clamp(picture, 0.0, 1.0);
  // on white paper the same number is how dark the ink is
  colour = vec4(vec3(mix(ink, 1.0 - ink, uPaper)), 1.0);
}`;
}
