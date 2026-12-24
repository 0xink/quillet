// Draws one full-screen triangle and lets the compiled program colour every pixel of it.
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID << 1 & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('This page needs WebGL2, which this browser does not offer.');
  let program = null, uniforms = {};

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
      for (const name of ['uSize', 'uMouse', 'uTime', 'uPaper']) uniforms[name] = gl.getUniformLocation(program, name);
    },

    draw({ time, mouse, paper }) {
      const scale = Math.min(devicePixelRatio, 1.5);
      const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
      if (!program || !w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uniforms.uSize, w, h);
      gl.uniform2f(uniforms.uMouse, mouse.x, mouse.y);
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform1f(uniforms.uPaper, paper ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
