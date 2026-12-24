// Draws one full-screen triangle and lets the compiled program colour every pixel of it.
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID << 1 & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

// the simulation runs on its own small grid, several steps for every frame shown
const GRID = 240;
const STEPS = 12;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('This page needs WebGL2, which this browser does not offer.');
  let program = null, uniforms = {}, memory = false;
  // two copies of the state: each step reads one and writes the other
  let state = null;
  const floats = gl.getExtension('EXT_color_buffer_float');
  const format = gl.getExtension('OES_texture_float_linear') ? [gl.RGBA32F, gl.FLOAT] : [gl.RGBA16F, gl.HALF_FLOAT];

  function createState(width, height) {
    const sides = [0, 1].map(() => {
      const texture = gl.createTexture(), target = gl.createFramebuffer();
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

  function forget() {
    state?.sides.forEach(({ texture, target }) => { gl.deleteTexture(texture); gl.deleteFramebuffer(target); });
    state = null;
  }

  function build(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  return {
    /** Swaps in a new program. The old one keeps running if this one fails. */
    load(fragment) {
      const next = gl.createProgram();
      const shaders = [build(gl.VERTEX_SHADER, VERTEX), build(gl.FRAGMENT_SHADER, fragment)];
      shaders.forEach((s) => gl.attachShader(next, s));
      gl.linkProgram(next);
      if (!gl.getProgramParameter(next, gl.LINK_STATUS)) {
        const log = gl.getShaderInfoLog(shaders[1]) || gl.getProgramInfoLog(next);
        gl.deleteProgram(next);
        throw new Error(`The graphics card rejected this program: ${log}`);
      }
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteProgram(program);
      program = next;
      gl.useProgram(program);
      memory = fragment.includes('#define MEMORY');
      if (memory && !floats) throw new Error('This graphics card cannot run programs that use keep.');
      for (const name of ['uSize', 'uMouse', 'uTime', 'uPaper', 'uStep', 'uState']) uniforms[name] = gl.getUniformLocation(program, name);
    },

    /** Clears everything the program has kept. */
    forget,

    draw({ time, mouse, paper, running }) {
      const scale = Math.min(devicePixelRatio, 1.5);
      const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
      if (!program || !w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.uniform2f(uniforms.uMouse, mouse.x, mouse.y);
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform1f(uniforms.uPaper, paper ? 1 : 0);
      gl.uniform1i(uniforms.uState, 0);

      if (memory) {
        const columns = Math.round((GRID * w) / h);
        if (!state || state.width !== columns) { forget(); state = createState(columns, GRID); }
        gl.viewport(0, 0, state.width, state.height);
        gl.uniform2f(uniforms.uSize, state.width, state.height);
        gl.uniform1f(uniforms.uStep, 1);
        for (let i = 0; running && i < STEPS; i++) {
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
