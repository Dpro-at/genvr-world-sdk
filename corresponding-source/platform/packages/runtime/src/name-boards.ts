import { CanvasTexture, BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three/webgpu';

/** One board: its text and the middle of its face, `right` and `up` from there (half sizes, meters). */
export interface NameBoard {
  title: string;
  /** Lines under the title; a plate on a desk has none. */
  people?: readonly { name: string; working: boolean }[];
  middle: Vector3; turn: Quaternion; width: number; height: number;
}

const WIDE = 2048, BOARD = { w: 512, h: 464 }, PLATE = { w: 256, h: 64 }, MOST = 8192;
/** People on one board; the last line then tells how many more there are. */
const LINES = 6;

/** The names at the doors and desks of a company: all in one picture and one mesh, drawn again only when a text changes. */
export class NameBoards {
  readonly mesh = new Mesh(new BufferGeometry(), new MeshBasicNodeMaterial({ toneMapped: false }));
  #texture: CanvasTexture | null = null;
  #drawn = '';

  constructor() { this.mesh.name = 'name-boards'; this.mesh.visible = false; this.mesh.frustumCulled = false; }

  show(boards: readonly NameBoard[]): void {
    const drawn = JSON.stringify(boards);
    if (drawn === this.#drawn) return;
    this.#drawn = drawn;
    this.mesh.visible = boards.length > 0;
    if (!boards.length) return;
    const cells: { board: NameBoard; x: number; y: number; w: number; h: number }[] = [];
    let x = 0, y = 0, row = 0;
    for (const board of [...boards].sort((a, b) => Number(!a.people) - Number(!b.people))) {
      const { w, h } = board.people ? BOARD : PLATE;
      if (x + w > WIDE || (row && row !== h)) { x = 0; y += row; }
      if (y + h > MOST) break;
      cells.push({ board, x, y, w, h }); x += w; row = h;
    }
    const canvas = document.createElement('canvas');
    canvas.width = WIDE; canvas.height = y + row;
    const g = canvas.getContext('2d')!;
    for (const c of cells) draw(g, c);
    this.#texture?.dispose();
    const texture = (this.#texture = new CanvasTexture(canvas));
    texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8;
    const at = new Float32Array(cells.length * 12), uv = new Float32Array(cells.length * 8), index: number[] = [], p = new Vector3();
    cells.forEach(({ board, x: cx, y: cy, w, h }, n) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], k) => {
        p.set((sx! * board.width) / 2, (sy! * board.height) / 2, 0).applyQuaternion(board.turn).add(board.middle).toArray(at, n * 12 + k * 3);
        uv[n * 8 + k * 2] = (cx + (sx! > 0 ? w : 0)) / canvas.width; uv[n * 8 + k * 2 + 1] = 1 - (cy + (sy! > 0 ? 0 : h)) / canvas.height;
      });
      index.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(at, 3)); geometry.setAttribute('uv', new BufferAttribute(uv, 2)); geometry.setIndex(index);
    this.mesh.geometry.dispose(); this.mesh.geometry = geometry;
    this.mesh.material.map = texture; this.mesh.material.needsUpdate = true;
  }

  dispose(): void { this.#texture?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

function draw(g: CanvasRenderingContext2D, { board, x, y, w, h }: { board: NameBoard; x: number; y: number; w: number; h: number }) {
  const font = (size: number, weight: number) => { g.font = `${weight} ${size}px system-ui, sans-serif`; };
  const write = (text: string, tx: number, ty: number, room: number) => { while (g.measureText(text).width > room && text.length > 2) text = text.replace(/…$/, '').slice(0, -1).trimEnd() + '…'; g.fillText(text, tx, ty); };
  g.textBaseline = 'middle';
  if (!board.people) {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1d2742'; g.textAlign = 'center'; font(34, 700); write(board.title, x + w / 2, y + h / 2 + 2, w - 20);
    return;
  }
  g.fillStyle = '#1d2742'; g.fillRect(x, y, w, h);
  g.fillStyle = '#ffffff'; g.fillRect(x, y, w, 100);
  g.fillStyle = '#1d2742'; g.textAlign = 'left'; font(50, 800); write(board.title, x + 28, y + 53, w - 56);
  const all = board.people, rows = all.length > LINES ? all.slice(0, LINES - 1) : all;
  font(38, 600);
  rows.forEach(({ name, working }, i) => {
    const line = y + 134 + i * 57;
    g.fillStyle = working ? '#3fcf8e' : '#7c88a6'; g.beginPath(); g.arc(x + 42, line, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; write(name, x + 72, line + 2, w - 100);
  });
  if (rows.length < all.length) { g.fillStyle = '#b9c3dc'; write(`+${all.length - rows.length}`, x + 72, y + 134 + (LINES - 1) * 57, w - 100); }
}
