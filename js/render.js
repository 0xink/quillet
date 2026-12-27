// Draws one full-screen triangle and lets the compiled program colour every pixel of it.
import { columnsFor, overlap, ROWS } from './grid.js';
import { createQuality, createTicks } from './timing.js';

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// how many times the simulation runs for each tick
const STEPS = 8;

/** `restored` runs when the browser gives the graphics context back, to reload the program. */
export function createRenderer(canvas, restored) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('This page needs WebGL2, which this browser does not offer.');
  let program = null;
  let uniforms = {};
  let memory = false;
  let before = 0;
  const quality = createQuality();
  const ticks = createTicks();
  // two copies of the state: each step reads one and writes the other
  let state = null;
  let floats = gl.getExtension('EXT_color_buffer_float');
  let format = gl.getExtension('OES_texture_float_linear')
    ? [gl.RGBA32F, gl.FLOAT]
    : [gl.RGBA16F, gl.HALF_FLOAT];

  function createState(width, height) {
    const sides = [0, 1].map(() => {
      const texture = gl.createTexture();
      const target = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, format[0], width, height, 0, gl.RGBA, format[1], null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, target };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { width, height, sides };
  }

  function release(old) {
    old?.sides.forEach(({ texture, target }) => {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(target);
    });
  }

  function forget() {
    release(state);
    state = null;
  }

  // a new width keeps what was there, centred, the same way the picture is centred on screen
  function resize(columns) {
    const old = state;
    state = createState(columns, ROWS);
    if (!old) return;
    const { shared, from, to } = overlap(old.width, columns);
    old.sides.forEach((side, i) => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, side.target);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, state.sides[i].target);
      gl.blitFramebuffer(
        from,
        0,
        from + shared,
        ROWS,
        to,
        0,
        to + shared,
        ROWS,
        gl.COLOR_BUFFER_BIT,
        gl.NEAREST,
      );
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    release(old);
  }

  function build(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  // phones take the context away from background tabs; without preventDefault it never comes back
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    program = state = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    floats = gl.getExtension('EXT_color_buffer_float');
    format = gl.getExtension('OES_texture_float_linear')
      ? [gl.RGBA32F, gl.FLOAT]
      : [gl.RGBA16F, gl.HALF_FLOAT];
    restored();
  });

  return {
    /** Swaps in a new program. The old one keeps running if this one fails. */
    load(fragment) {
      if (gl.isContextLost()) return;
      const keeps = fragment.includes('#define MEMORY');
      if (keeps && !floats)
        throw new Error('This graphics card cannot run programs that use keep.');
      const next = gl.createProgram();
      const shaders = [build(gl.VERTEX_SHADER, VERTEX), build(gl.FRAGMENT_SHADER, fragment)];
      shaders.forEach((s) => gl.attachShader(next, s));
      gl.linkProgram(next);
      if (!gl.getProgramParameter(next, gl.LINK_STATUS)) {
        const log = gl.getShaderInfoLog(shaders[1]) || gl.getProgramInfoLog(next);
        gl.deleteProgram(next);
        shaders.forEach((s) => gl.deleteShader(s));
        throw new Error(`The graphics card rejected this program: ${log}`);
      }
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteProgram(program);
      program = next;
      gl.useProgram(program);
      quality.reset();
      memory = keeps;
      for (const name of ['uSize', 'uMouse', 'uTime', 'uPaper', 'uStep', 'uState'])
        uniforms[name] = gl.getUniformLocation(program, name);
    },

    /** Clears everything the program has kept. */
    forget,

    /** `expected` is the milliseconds between frames that the chosen frame rate calls for. */
    draw({ time, mouse, paper, running, expected }) {
      const now = performance.now();
      const gap = now - before;
      before = now;
      ticks.pass(gap);
      quality.frame(gap, expected);
      const scale = Math.min(devicePixelRatio, 1) * quality.share();
      const w = Math.round(canvas.clientWidth * scale);
      const h = Math.round(canvas.clientHeight * scale);
      if (!program || !w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.uniform2f(uniforms.uMouse, mouse.x, mouse.y);
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform1f(uniforms.uPaper, paper ? 1 : 0);
      gl.uniform1i(uniforms.uState, 0);

      if (memory) {
        // from the size on the page, so a change of quality leaves the simulation alone
        const columns = columnsFor(canvas.clientWidth, canvas.clientHeight);
        if (!state || state.width !== columns) resize(columns);
        gl.viewport(0, 0, state.width, state.height);
        gl.uniform2f(uniforms.uSize, state.width, state.height);
        gl.uniform1f(uniforms.uStep, 1);
        const steps = running ? ticks.take() * STEPS : 0;
        for (let i = 0; i < steps; i++) {
          const [from, to] = state.sides;
          gl.bindTexture(gl.TEXTURE_2D, from.texture);
          gl.bindFramebuffer(gl.FRAMEBUFFER, to.target);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          state.sides.reverse();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.bindTexture(gl.TEXTURE_2D, state?.sides[0].texture ?? null);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uniforms.uSize, w, h);
      gl.uniform1f(uniforms.uStep, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
