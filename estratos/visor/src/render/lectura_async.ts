// R1 · lectura de píxeles sin bloquear el hilo. `renderer.readRenderTargetPixels` llama gl.readPixels, que espera a que la GPU
// termine TODO lo encolado (medido: ~200 ms por entrada a primera persona en elegirVista y otros ~200 ms en el GVI).
// Aquí se lee a un PIXEL_PACK_BUFFER (WebGL2), se pone un fenceSync y se consulta en los cuadros siguientes sin esperar;
// recién cuando la GPU terminó se copia con getBufferSubData. Si no hay WebGL2, cae a la lectura síncrona.

/** Lee (x, y, w, h) del render target `rt` a `destino` (Uint8Array RGBA) sin bloquear; resuelve cuando los datos están. */
export function leerPixelesAsync(renderer: any, rt: any, x: number, y: number, w: number, h: number, destino: Uint8Array): Promise<void> {
  const gl: WebGL2RenderingContext = renderer.getContext();
  if (typeof (gl as any).fenceSync !== 'function') { renderer.readRenderTargetPixels(rt, x, y, w, h, destino); return Promise.resolve(); }
  const pbo = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, destino.byteLength, gl.STREAM_READ);
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt);
  gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  renderer.setRenderTarget(prev);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush();
  return new Promise<void>((res) => {
    const t0 = performance.now();
    const mirar = () => {
      const st = gl.clientWaitSync(sync, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 2000) { requestAnimationFrame(mirar); return; }
      gl.deleteSync(sync);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, destino); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(pbo); res();
    };
    requestAnimationFrame(mirar);
  });
}
