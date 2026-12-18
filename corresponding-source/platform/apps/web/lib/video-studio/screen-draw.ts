import { DEFAULT_SCREEN, frameFor, pointerAt, zoomAt, type FilmProject, type Media, type ScreenDevice } from '@genvr/film';

/**
 * Screen films (board FL7b): the zoom, the pointer and the device frame of a screen recording, drawn the same way
 * in the editor's Program monitor, in an MCP frame and in the exported video. The pointer is drawn here from the
 * recording's pointer file; it is never part of the recorded picture.
 */
export interface ScreenView {
  zoom: { scale: number; x: number; y: number };
  pointer: { x: number; y: number; pressedAgo: number | null } | null;
  look: 'shown' | 'hidden'; size: number; ring: boolean;
  frame: 'none' | 'laptop' | 'phone' | 'browser';
  device: ScreenDevice;
}

/** What to draw at one moment, from the top picture's recording; null when it is not a screen recording. */
export function screenViewAt(project: FilmProject, top: { media: Media; time: number } | undefined, at: number): ScreenView | null {
  const screen = top?.media.screen;
  if (!screen) return null;
  const settings = { ...DEFAULT_SCREEN, ...project.screen, pointer: { ...DEFAULT_SCREEN.pointer, ...project.screen?.pointer } };
  return {
    zoom: zoomAt(settings.zooms, at),
    pointer: settings.pointer.look === 'hidden' ? null : pointerAt(screen.pointer, top.time * 1000, settings.pointer.smooth),
    look: settings.pointer.look, size: settings.pointer.size, ring: settings.pointer.ring,
    frame: frameFor(settings.frame, screen.device), device: screen.device,
  };
}

type Rect = { x: number; y: number; w: number; h: number };
const fit = (outer: Rect, ratio: number): Rect => {
  const w = Math.min(outer.w, outer.h * ratio), h = w / ratio;
  return { x: outer.x + (outer.w - w) / 2, y: outer.y + (outer.h - h) / 2, w, h };
};
function rounded(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

/** The frame around the page and the place left for the page inside it. */
function drawDevice(ctx: CanvasRenderingContext2D, frame: ScreenView['frame'], area: Rect, ratio: number): Rect {
  if (frame === 'none') return fit(area, ratio);
  const unit = Math.min(area.w, area.h);
  if (frame === 'phone') {
    const body = fit({ x: area.x, y: area.y + unit * 0.04, w: area.w, h: area.h - unit * 0.08 }, ratio * 0.93);
    const bezel = Math.max(4, body.w * 0.045);
    ctx.fillStyle = '#16181d'; rounded(ctx, body, body.w * 0.12); ctx.fill();
    ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = Math.max(1, bezel * 0.18); ctx.stroke();
    const page = { x: body.x + bezel, y: body.y + bezel, w: body.w - bezel * 2, h: body.h - bezel * 2 };
    ctx.save(); rounded(ctx, page, body.w * 0.09); ctx.clip(); return page;
  }
  if (frame === 'browser') {
    const bar = unit * 0.06;
    const win = fit({ x: area.x + unit * 0.04, y: area.y + unit * 0.04, w: area.w - unit * 0.08, h: area.h - unit * 0.08 }, ratio * (1 / (1 + 0.06 / ratio)));
    ctx.fillStyle = '#e4e7ec'; rounded(ctx, win, bar * 0.35); ctx.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(win.x + bar * (0.5 + i * 0.45), win.y + bar / 2, bar * 0.13, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#ffffff'; rounded(ctx, { x: win.x + bar * 1.9, y: win.y + bar * 0.2, w: win.w - bar * 2.4, h: bar * 0.6 }, bar * 0.3); ctx.fill();
    const page = { x: win.x, y: win.y + bar, w: win.w, h: win.h - bar };
    ctx.save(); ctx.beginPath(); ctx.rect(page.x, page.y, page.w, page.h); ctx.clip(); return page;
  }
  // Laptop: a screen with a thin dark border and a base under it.
  const screen = fit({ x: area.x + unit * 0.06, y: area.y + unit * 0.05, w: area.w - unit * 0.12, h: area.h - unit * 0.14 }, ratio);
  const border = Math.max(4, screen.w * 0.018);
  const outer = { x: screen.x - border, y: screen.y - border, w: screen.w + border * 2, h: screen.h + border * 2 };
  ctx.fillStyle = '#16181d'; rounded(ctx, outer, border * 1.6); ctx.fill();
  ctx.fillStyle = '#c9cfd9'; rounded(ctx, { x: outer.x - outer.w * 0.06, y: outer.y + outer.h, w: outer.w * 1.12, h: Math.max(4, outer.h * 0.035) }, border); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(screen.x, screen.y, screen.w, screen.h); ctx.clip(); return screen;
}

/** `unit` is the pointer's base size in canvas pixels (2.5% of the page's height, a little more when zoomed). */
function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, view: ScreenView, unit: number) {
  const s = Math.max(12, unit * view.size);
  const p = view.pointer!;
  if (view.ring && p.pressedAgo !== null && p.pressedAgo < 0.45) {
    const k = p.pressedAgo / 0.45;
    ctx.strokeStyle = `rgba(14,116,144,${0.7 * (1 - k)})`; ctx.lineWidth = Math.max(2, s * 0.18);
    ctx.beginPath(); ctx.arc(x, y, s * (0.6 + k * 1.2), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 19.5, s / 19.5);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.5, 13); ctx.lineTo(7.5, 19.5); ctx.lineTo(10.5, 18); ctx.lineTo(7.5, 12); ctx.lineTo(13, 12); ctx.closePath();
  ctx.fillStyle = '#0b0d12'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.restore();
}

/**
 * Draws a screen recording's picture with its frame, zoom and pointer onto the whole canvas. `picture` is the
 * composited film picture; the recording sits in it at its own aspect, so zoom and pointer use that part.
 */
export function drawScreen(ctx: CanvasRenderingContext2D, picture: CanvasImageSource & { width?: number; height?: number }, w0: number, h0: number, view: ScreenView) {
  const canvas = ctx.canvas, ratio = view.device.w / view.device.h;
  // Where the recording sits inside the composited picture (it is fitted, not stretched).
  const source = fit({ x: 0, y: 0, w: w0, h: h0 }, ratio);
  const page = drawDevice(ctx, view.frame, { x: 0, y: 0, w: canvas.width, h: canvas.height }, ratio);
  const { scale, x, y } = view.zoom;
  const sw = source.w / scale, sh = source.h / scale;
  const sx = source.x + Math.max(0, Math.min(source.w - sw, x * source.w - sw / 2));
  const sy = source.y + Math.max(0, Math.min(source.h - sh, y * source.h - sh / 2));
  ctx.drawImage(picture, sx, sy, sw, sh, page.x, page.y, page.w, page.h);
  if (view.pointer) {
    const px = page.x + ((source.x + view.pointer.x * source.w) - sx) / sw * page.w;
    const py = page.y + ((source.y + view.pointer.y * source.h) - sy) / sh * page.h;
    if (px >= page.x - 2 && px <= page.x + page.w && py >= page.y - 2 && py <= page.y + page.h) drawPointer(ctx, px, py, view, page.h * 0.025 * Math.sqrt(scale));
  }
  if (view.frame !== 'none') ctx.restore();
}
