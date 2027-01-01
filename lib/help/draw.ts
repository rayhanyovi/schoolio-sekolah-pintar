import {
  changeAt,
  ease,
  handAt,
  progress,
  spotAt,
  viewAt,
  wholeView,
  type Camera,
  type Film,
} from "./timeline";
import type { Box } from "./types";

const INK = "53,25,29";

/** Menyusun layar utuh dari layar pertama dan potongan-potongan sesudahnya. */
export class Frames {
  private images: HTMLImageElement[];
  private ready: boolean[];
  private made = new Map<number, HTMLCanvasElement>();

  constructor(
    private film: Film,
    private urls: string[],
  ) {
    this.images = urls.map(() => new Image());
    this.ready = urls.map(() => false);
  }

  /** Semua gambar, dari yang paling dulu dipakai. */
  async load(onReady: () => void) {
    await Promise.all(
      this.images.map(async (image, i) => {
        image.src = this.urls[i];
        await image.decode();
        this.ready[i] = true;
        onReady();
      }),
    );
  }

  has(frame: number) {
    for (let i = 0; i <= frame; i += 1) if (!this.ready[i]) return false;
    return true;
  }

  get(frame: number): HTMLCanvasElement {
    const known = this.made.get(frame);
    if (known) return known;
    const [W, H] = this.film.size;
    const first = this.images[0];
    const scale = first.naturalWidth / W;
    // Mulai dari layar terdekat yang sudah jadi, atau yang mengganti semuanya.
    let base = frame;
    const isWhole = (i: number) => {
      if (i === 0) return true;
      const [, , , w, h] = this.film.patches[i - 1];
      return w >= W && h >= H;
    };
    while (!isWhole(base) && !this.made.has(base)) base -= 1;
    const canvas = this.made.size >= 3 ? this.takeOldest(frame) : document.createElement("canvas");
    canvas.width = W * scale;
    canvas.height = H * scale;
    const pen = canvas.getContext("2d")!;
    const from = this.made.get(base);
    if (from) pen.drawImage(from, 0, 0);
    for (let i = from ? base + 1 : base; i <= frame; i += 1) {
      const [, x, y] = i ? this.film.patches[i - 1] : ["", 0, 0];
      pen.drawImage(this.images[i], x * scale, y * scale);
    }
    this.made.set(frame, canvas);
    return canvas;
  }

  private takeOldest(frame: number) {
    const key = [...this.made.keys()].sort((a, b) => Math.abs(b - frame) - Math.abs(a - frame))[0];
    const canvas = this.made.get(key)!;
    this.made.delete(key);
    return canvas;
  }
}

const roundBox = (pen: CanvasRenderingContext2D, [x, y, w, h]: Box, radius: number) =>
  pen.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));

export function draw(
  pen: CanvasRenderingContext2D,
  stage: { w: number; h: number; dpr: number },
  film: Film,
  camera: Camera,
  frames: Frames,
  t: number,
) {
  const [W, H] = film.size;
  const view = viewAt(camera, wholeView(film.size, stage.w / stage.h), t);
  const zoom = stage.w / view.w;
  const isPhone = film.device === "phone";

  pen.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
  pen.clearRect(0, 0, stage.w, stage.h);
  pen.translate(stage.w / 2 - view.x * zoom, stage.h / 2 - view.y * zoom);
  pen.scale(zoom, zoom);
  pen.imageSmoothingQuality = "high";

  pen.save();
  pen.beginPath();
  roundBox(pen, [0, 0, W, H], isPhone ? 26 : 12);
  pen.clip();
  drawScreen(pen, film, frames, t);
  const spot = spotAt(film, t);
  if (spot) {
    const [x, y, w, h] = spot.box;
    const pad = isPhone ? 5 : 8;
    const grow = pad + (1 - spot.strength) * 14;
    pen.beginPath();
    pen.rect(0, 0, W, H);
    roundBox(pen, [x - grow, y - grow, w + grow * 2, h + grow * 2], 16);
    pen.fillStyle = `rgba(${INK},${0.42 * spot.strength})`;
    pen.fill("evenodd");
  }
  pen.restore();

  drawHand(pen, film, zoom, t);
}

function drawScreen(pen: CanvasRenderingContext2D, film: Film, frames: Frames, t: number) {
  const [W, H] = film.size;
  const whole = (frame: number) => pen.drawImage(frames.get(frame), 0, 0, W, H);
  const change = changeAt(film, t);
  if (!change) return whole(0);
  const p = progress(change, t);
  if (p >= 1) return whole(change.b);

  whole(change.a);
  if (change.how === "fade") {
    pen.globalAlpha = p;
    whole(change.b);
    pen.globalAlpha = 1;
  } else if (change.how === "slide") {
    const [x, y, w, h] = change.area;
    const moved = change.by * ease(p);
    const [a, b] = [frames.get(change.a), frames.get(change.b)];
    const scale = a.width / W;
    pen.save();
    pen.beginPath();
    pen.rect(x, y, w, h);
    pen.clip();
    const part = (image: HTMLCanvasElement, shift: number) =>
      pen.drawImage(image, x * scale, y * scale, w * scale, h * scale, x, y + shift, w, h);
    part(a, -moved);
    part(b, change.by - moved);
    pen.restore();
  } else {
    const total = change.rows.reduce((sum, row) => sum + row[2], 0);
    let left = total * p;
    if (!total) return;
    // Kolomnya langsung yang sudah terisi, lalu huruf yang belum diketik ditutup
    // warna kolomnya. Jadi teks contohnya hilang begitu huruf pertama muncul.
    const [fx, fy, fw, fh] = change.field;
    const typed = frames.get(change.b);
    const scale = typed.width / W;
    pen.drawImage(typed, fx * scale, fy * scale, fw * scale, fh * scale, fx, fy, fw, fh);
    for (const [x, y, w, h] of change.rows) {
      // Per huruf, kira-kira.
      const shown = Math.max(0, Math.min(w, Math.ceil(left / 7.5) * 7.5));
      // Kolom tanggal dan jam punya ikon di ujung kanannya, yang tetap terlihat.
      const hasIcon = h >= fh && x + w > fx + fw - 18;
      const hidden = w - shown - (hasIcon ? 28 : 0);
      if (hidden > 0) {
        const inset = h >= fh ? 3 : 0;
        pen.drawImage(
          typed, (x - 3) * scale, (y + inset) * scale, 1, (h - inset * 2) * scale,
          x + shown, y + inset, hidden, h - inset * 2,
        );
      }
      if (left > 0 && left < w) {
        pen.fillStyle = `rgb(${INK})`;
        pen.fillRect(x + shown + 1, y + h / 2 - 9, 1.5, 18);
      }
      left -= w;
    }
  }
}

let arrow: Path2D | undefined;

function drawHand(pen: CanvasRenderingContext2D, film: Film, zoom: number, t: number) {
  const { x, y, since, isMoving } = handAt(film, t);
  const isPhone = film.device === "phone";

  const ring = since / 620;
  if (ring < 1) {
    const press = film.presses.findLast(({ at }) => at <= t)!;
    pen.beginPath();
    pen.arc(press.x, press.y, 8 + ease(ring) * 26, 0, Math.PI * 2);
    pen.fillStyle = `rgba(${INK},${0.2 * (1 - ring)})`;
    pen.fill();
  }
  const pressed = since < 200 ? Math.sin((since / 200) * Math.PI) : 0;
  pen.save();
  pen.translate(x, y);
  if (isPhone) {
    // Di HP tidak ada kursor: bulatan ini jarinya.
    const strength = isMoving ? 1 : 1 - Math.min(1, Math.max(0, since - 250) / 350);
    if (strength > 0) {
      const size = (19 - pressed * 4) * Math.max(0.7, Math.min(1, 1 / zoom + 0.25));
      pen.beginPath();
      pen.arc(0, 0, size, 0, Math.PI * 2);
      pen.fillStyle = `rgba(${INK},${0.34 * strength})`;
      pen.fill();
      pen.lineWidth = 2.5;
      pen.strokeStyle = `rgba(255,255,255,${0.95 * strength})`;
      pen.stroke();
    }
  } else {
    // Ukurannya di layar hampir tetap, sejauh apa pun kameranya.
    const size = (1.55 - pressed * 0.22) / Math.sqrt(zoom);
    pen.scale(size, size);
    pen.lineJoin = "round";
    pen.lineWidth = 2.6;
    pen.strokeStyle = "#fff";
    arrow ??= new Path2D("M0 0v17.2l4.3-4 2.7 6.3 3.1-1.3-2.7-6.2h5.9z");
    pen.stroke(arrow);
    pen.fillStyle = `rgb(${INK})`;
    pen.fill(arrow);
  }
  pen.restore();
}
