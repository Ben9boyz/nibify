// The graphics card's side of a painted background (lib/brush.ts): one shader over the whole of a canvas.
const VERT = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';

export type Canvas = HTMLCanvasElement | OffscreenCanvas;

/** A canvas's card, ready to be drawn over in one go; null: it can't. `quick`: only one that isn't the processor in disguise.
 *  `kept`: for one picture, taken from it once `drawn`. */
export function cardOf(canvas: Canvas, quick: boolean, kept = false): WebGLRenderingContext | null {
  if (typeof WebGLRenderingContext === 'undefined') return null;
  const how = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: quick, preserveDrawingBuffer: kept } as const;
  // (both kinds of canvas have it, which their types can't say of either)
  const of = canvas as HTMLCanvasElement;
  const gl = ((kept && of.getContext('webgl2', how)) || of.getContext('webgl', how)) as WebGLRenderingContext | null;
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

/** Once the card is done with what it was given: a picture asked for before that holds the whole window up until it is. */
export async function drawn(gl: WebGLRenderingContext): Promise<void> {
  const two = gl as Partial<WebGL2RenderingContext> & WebGLRenderingContext;
  const mark = two.fenceSync?.(0x9117 /* SYNC_GPU_COMMANDS_COMPLETE */, 0);
  gl.flush();
  if (!mark) return;
  for (let looks = 0; looks < 500 && !gl.isContextLost(); looks++) {
    await new Promise((r) => setTimeout(r, 8));
    if (two.getSyncParameter!(mark, 0x9114 /* SYNC_STATUS */) === 0x9119 /* SIGNALED */) break;
  }
  two.deleteSync!(mark);
}
