// The graphics card's side of a painted background (lib/live.ts, lib/scenes.ts): one shader over the whole of a canvas.
const VERT = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';

/** A canvas's card, ready to be drawn over in one go; null: it can't. `quick`: only one that isn't the processor in disguise. */
export function cardOf(canvas: HTMLCanvasElement, quick: boolean): WebGLRenderingContext | null {
  if (typeof WebGLRenderingContext === 'undefined') return null;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: quick });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return gl;
}

export interface Shader {
  program: WebGLProgram;
  place(name: string): WebGLUniformLocation | null;
}
/** A shader made ready beside everything else (asked for at once, a long one holds the window up while it's put together). */
export async function shaderOf(gl: WebGLRenderingContext, code: string): Promise<Shader | null> {
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, code]] as const) {
    const part = gl.createShader(kind)!;
    gl.shaderSource(part, text);
    gl.compileShader(part);
    gl.attachShader(program, part);
  }
  gl.bindAttribLocation(program, 0, 'at');
  gl.linkProgram(program);
  while (beside && !gl.isContextLost() && !gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
  if (gl.isContextLost() || !gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    place: (name) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name)!;
    },
  };
}
