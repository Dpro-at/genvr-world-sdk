import type { PictureMove } from '@genvr/film';

/** How much closer the camera is at the near end of a move (12 % bigger). */
const ZOOM = 1.12;
/** Slow in, slow out, so a picture shot never starts or stops with a jolt. */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The camera over a still picture at `t` (0 at the start of the shot, 1 at its end): how much bigger than the
 * frame the picture is drawn, and its centre's offset as a share of the frame (positive x: to the right).
 */
export function pictureView(move: PictureMove, t: number): { scale: number; x: number } {
  const k = ease(Math.min(1, Math.max(0, t))), side = (ZOOM - 1) / 2;
  switch (move) {
    case 'in': return { scale: 1 + (ZOOM - 1) * k, x: 0 };
    case 'out': return { scale: ZOOM - (ZOOM - 1) * k, x: 0 };
    // The camera moves left, so the picture slides right (and the other way round).
    case 'left': return { scale: ZOOM, x: -side + 2 * side * k };
    case 'right': return { scale: ZOOM, x: side - 2 * side * k };
    default: return { scale: 1, x: 0 };
  }
}

/** Draws the picture to fill the frame (cropped, never stretched) with the camera at `t`. */
export function drawPicture(ctx: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, move: PictureMove, t: number) {
  const { width: W, height: H } = ctx.canvas, view = pictureView(move, t);
  const fill = Math.max(W / image.width, H / image.height) * view.scale;
  const w = image.width * fill, h = image.height * fill;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(image, (W - w) / 2 + view.x * W, (H - h) / 2, w, h);
}

/**
 * Makes a still picture into a silent WebM shot of `seconds` with a slow camera move (board FL4). It plays in real
 * time, like an export, so the editor must stay visible while it runs.
 */
export async function bakePicture(picture: Blob, move: PictureMove, seconds: number, size: { width: number; height: number }, signal: AbortSignal): Promise<Blob> {
  const image = await createImageBitmap(picture).catch(() => { throw new Error('That file is not a picture this browser can read (use PNG, JPEG or WebP).'); });
  try {
    if (document.hidden) throw new Error('Keep the editor visible while the picture shot is made.');
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) throw new Error('WebM recording is unavailable in this browser.');
    const canvas = document.createElement('canvas'); canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Video canvas unavailable.');
    drawPicture(ctx, image, move, 0);
    const stream = canvas.captureStream(30), chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((ok) => { recorder.onstop = () => ok(); });
    recorder.start(250);
    const begin = performance.now(), length = seconds * 1000;
    await new Promise<void>((ok, fail) => {
      const frame = () => {
        if (signal.aborted) { fail(new Error('Cancelled.')); return; }
        const t = (performance.now() - begin) / length;
        drawPicture(ctx, image, move, t);
        if (t >= 1) ok(); else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }).finally(() => { recorder.stop(); stream.getTracks().forEach((track) => track.stop()); });
    await stopped;
    return new Blob(chunks, { type: 'video/webm' });
  } finally { image.close(); }
}
