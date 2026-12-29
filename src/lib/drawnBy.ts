// Whether the graphics card draws Spotify, or the processor: with its hardware acceleration off (or no driver for the
// card) the processor does it all, and everything is slow, whatever nibify does.
export function drawnBy(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return 'the PROCESSOR (no WebGL)';
    const names = gl.getExtension('WEBGL_debug_renderer_info');
    const by = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 120);
    // (given back at once: the 3D view needs one too, and there are few)
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return `${/swiftshader|llvmpipe|software|basic render/i.test(by) ? 'the PROCESSOR' : 'the graphics card'}, ${by}`;
  } catch (e) {
    return `(failed: ${String(e).slice(0, 80)})`;
  }
}

let slow: boolean | undefined;
/** The processor draws it: asked once, it can't change while Spotify runs. */
export const drawnSlowly = (): boolean => (slow ??= drawnBy().startsWith('the PROCESSOR'));
