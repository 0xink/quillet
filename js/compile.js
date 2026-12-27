// Turns a parsed program into a GLSL fragment shader.
// Every value is a number, and the last line is the brightness.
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
  atan: [2, 'q_atan', 'angle of the point (up, across)'],
  exp: [1, 'q_exp', 'grow exponentially'],
  log: [1, 'q_log', 'natural logarithm'],
  abs: [1, 'abs', 'drop the minus sign'],
  floor: [1, 'floor', 'round down'],
  fract: [1, 'fract', 'what is left after rounding down'],
  sqrt: [1, 'q_sqrt', 'square root, 0 below 0'],
  min: [2, 'min', 'the smaller one'],
  max: [2, 'max', 'the larger one'],
  step: [2, 'step', '0 below the edge, 1 above'],
  length: [2, 'q_length', 'distance to the point'],
  noise: [2, 'q_noise', 'smooth randomness'],
  past: [2, 'q_past', 'what keep held last step, a cells right and b cells up'],
  past2: [2, 'q_past2', 'the same for keep2'],
  smooth: [3, 'q_smooth', 'soft step between two edges'],
  mix: [3, 'mix', 'blend a to b'],
  clamp: [3, 'clamp', 'keep within two limits'],
};

// GLSL leaves some cases undefined, and graphics cards disagree about them. These pin them down.
const HELPERS = `
float q_sqrt(float v) { return sqrt(max(v, 0.0)); }
float q_atan(float u, float v) { return u == 0.0 && v == 0.0 ? 0.0 : atan(u, v); }
float q_exp(float v) { return exp(min(v, 60.0)); }
float q_log(float v) { return v > 0.0 ? log(v) : -60.0; }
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
vec4 q_state(float dx, float dy) {
  return texture(uState, gl_FragCoord.xy / uSize + vec2(dx, dy) / vec2(textureSize(uState, 0)));
}
float q_past(float dx, float dy) { return q_state(dx, dy).r; }
float q_past2(float dx, float dy) { return q_state(dx, dy).g; }
float q_hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float q_noise(float x, float y) {
  // f comes from c, so the two can never disagree at a boundary (that shows up as a thin line)
  vec2 q = vec2(x, y), c = floor(q), f = q - c;
  f = f * f * (3.0 - 2.0 * f);
  float below = mix(q_hash(c), q_hash(c + vec2(1, 0)), f.x);
  float above = mix(q_hash(c + vec2(0, 1)), q_hash(c + 1.0), f.x);
  return mix(below, above, f.y);
}`;

// A shared link runs as soon as it opens,
// so both the turns and the total work per pixel are capped.
const MAX_STEPS = 300;
// and for all the loops of a program together
const MAX_TOTAL_STEPS = 600;
// work is roughly one unit per operation. The heaviest example needs about 4,500
const MAX_WORK = 12000;
// a simulation runs its program many times a frame, so each run gets less
const MAX_WORK_MEMORY = 3000;
const COSTS = { noise: 10 };
// what each function reads, which some line has to set
const READS = { past: 'keep', past2: 'keep2' };
const RESERVED = ['i', 'repeat', 'end'];

const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);

// for "did you mean": how many typing slips turn one word into another.
// A swapped pair counts as one.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  d[0] = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]),
      );
      if (a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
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
  if (source.length > 6000)
    throw new QuilletError('Programs are limited to 6000 characters for now', 1, 1);
  const program = parse(source);
  // user names never reach GLSL: each becomes v0, v1, ... so they cannot collide with its keywords
  const variables = new Map();
  const hoisted = []; // names first set inside a repeat still have to outlive it
  const body = [];
  const loops = [];
  const reads = new Map(); // the first past and past2, to point at if nothing was kept for them
  let steps = 0;
  let work = 0;
  let turnsNow = 1;

  function emit(node) {
    const fail = (message) => {
      throw new QuilletError(message, node.line, node.col);
    };
    work += turnsNow * (COSTS[node.name] && node.kind === 'call' ? COSTS[node.name] : 1);
    if (work > MAX_WORK)
      fail('This is too much work for every pixel: use fewer turns or a shorter loop');
    switch (node.kind) {
      case 'number':
        return glslNumber(node);
      case 'negate':
        return `(-${emit(node.value)})`;
      case 'name': {
        if (variables.has(node.name)) return variables.get(node.name);
        if (node.name === 'i')
          return loops.length
            ? `float(${loops.at(-1)})`
            : fail('i counts the turns, so it only works inside repeat');
        if (has(INPUTS, node.name)) return INPUTS[node.name][0];
        if (has(FUNCTIONS, node.name)) fail(`${node.name} is a function, so it needs brackets`);
        const known = [...variables.keys(), ...Object.keys(INPUTS)];
        return fail(`I don't know what "${node.name}" is${suggest(node.name, known)}`);
      }
      case 'call': {
        if (!has(FUNCTIONS, node.name))
          fail(
            `There is no function called ${node.name}${suggest(node.name, Object.keys(FUNCTIONS))}`,
          );
        const [count, glsl] = FUNCTIONS[node.name];
        if (node.args.length !== count)
          fail(`${node.name} takes ${count} input${count > 1 ? 's' : ''}, not ${node.args.length}`);
        if (has(READS, node.name) && !reads.has(node.name)) reads.set(node.name, node);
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

  function assign({ name, value, line, col }) {
    if (has(INPUTS, name) || has(FUNCTIONS, name) || RESERVED.includes(name)) {
      throw new QuilletError(`${name} is built in, so pick another name`, line, col);
    }
    const code = emit(value); // before declaring, so "n = n + 1" needs an earlier n
    let known = variables.get(name);
    if (!known) {
      known = `v${variables.size}`;
      variables.set(name, known);
      if (!loops.length) return body.push(`float ${known} = ${code};`);
      hoisted.push(`float ${known} = 0.0;`);
    }
    body.push(`${known} = ${code};`);
  }

  function run(statement, turns) {
    const { name, count, line, col } = statement;
    turnsNow = turns;
    if (count) {
      const total = turns * count;
      const tooMany = (limit) => {
        throw new QuilletError(`That is too many turns: ${limit}`, line, col);
      };
      if (total > MAX_STEPS) tooMany(`the limit is ${MAX_STEPS}`);
      if (steps + total > MAX_TOTAL_STEPS) tooMany(`all loops together get ${MAX_TOTAL_STEPS}`);
      steps += total;
      const counter = `k${loops.length}`;
      body.push(`for (int ${counter} = 0; ${counter} < ${count}; ${counter}++) {`);
      loops.push(counter);
      statement.body.forEach((inner) => run(inner, total));
      loops.pop();
      body.push('}');
    } else if (name) {
      assign(statement);
    } else {
      throw new QuilletError(
        'Only the last line is drawn. Give this one a name, such as n = ...',
        line,
        col,
      );
    }
  }

  const final = program.at(-1);
  if (!final) throw new QuilletError('Write something to draw, such as: x', 1, 1);
  if (final.count)
    throw new QuilletError('Finish with a line that says what to draw', final.line, final.col);
  program.slice(0, -1).forEach((statement) => run(statement, 1));
  turnsNow = 1;
  if (final.name) {
    assign(final);
    body.push(`float picture = ${variables.get(final.name)};`);
  } else {
    body.push(`float picture = ${emit(final.value)};`);
  }

  for (const [name, { line, col }] of reads) {
    const kept = READS[name];
    if (variables.has(kept)) continue;
    throw new QuilletError(
      `${name} reads back ${kept}, so a line has to set it: ${kept} = ...`,
      line,
      col,
    );
  }

  // a program that keeps something is run as a simulation as well as being drawn
  const [kept, kept2] = ['keep', 'keep2'].map((name) => variables.get(name) ?? '0.0');
  const memory = variables.has('keep') || variables.has('keep2');
  if (memory && work > MAX_WORK_MEMORY) {
    throw new QuilletError(
      'This is too much work for a program that uses keep: make it smaller',
      final.line,
      final.col,
    );
  }

  const bounded = (value) => `clamp(${value}, -1000.0, 1000.0)`;
  return `#version 300 es
${memory ? '#define MEMORY' : ''}
precision highp float;
uniform vec2 uSize, uMouse;
uniform float uTime, uPaper, uStep;
uniform sampler2D uState;
out vec4 colour;
${HELPERS}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uSize) / min(uSize.x, uSize.y);
  ${[...hoisted, ...body].join('\n  ')}
  float ink = clamp(picture, 0.0, 1.0);
  // on white paper the same number is how dark the ink is
  colour = vec4(vec3(mix(ink, 1.0 - ink, uPaper)), 1.0);
  // during a simulation step, write down what to remember instead
  if (uStep > 0.5) colour = vec4(${bounded(kept)}, ${bounded(kept2)}, 0.0, 1.0);
}`;
}
