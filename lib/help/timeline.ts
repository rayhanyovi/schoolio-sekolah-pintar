import type { Box, Device, Patch, Recording } from "./types";

/*
 * Mengubah rekaman menjadi film: kapan kursor bergerak, kapan layarnya berganti,
 * dan ke mana kamera melihat. Semuanya dihitung di depan, jadi bisa dimulai dari
 * detik mana saja.
 */

type Point = { x: number; y: number };
/** Titik tengah yang dilihat kamera dan lebarnya, dalam piksel aplikasi. */
export type View = Point & { w: number };
type Span = { from: number; to: number };

/** Pergantian layar dari gambar `a` ke gambar `b`. */
export type Change = Span & { a: number; b: number } & (
    | { how: "fade" }
    | { how: "slide"; area: Box; by: number }
    | { how: "type"; field: Box; rows: Box[] }
  );

export type Film = {
  size: [number, number];
  device: Device;
  /** Gambar 1, 2, dan seterusnya; gambar 0 adalah layar pertama. */
  patches: Patch[];
  changes: Change[];
  hand: (Span & { a: Point; b: Point })[];
  presses: (Point & { at: number })[];
  spots: (Span & { box: Box })[];
  /** Yang harus terlihat kamera mulai saat itu. Null berarti seluruh layar. */
  aims: { at: number; box: Box | null }[];
  steps: (Span & { rest: number })[];
  end: number;
};

const START = 700;
const HAND = 800;
const FADE = 260;
const PRESS = 140;
/** Kecepatan baca yang santai. */
const reading = (text: string) => 900 + text.length * 52;
const middle = ([x, y, w, h]: Box): Point => ({ x: x + w / 2, y: y + h / 2 });
const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

const overlap = (a: Box, b: Box): Box | null => {
  const [x, y] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  const [w, h] = [Math.min(a[0] + a[2], b[0] + b[2]) - x, Math.min(a[1] + a[3], b[1] + b[3]) - y];
  return w > 0 && h > 0 ? [x, y, w, h] : null;
};

export function makeFilm({ size, steps }: Recording, says: string[], device: Device): Film {
  const [W, H] = size;
  const film: Film = {
    size,
    device,
    patches: [],
    changes: [],
    hand: [],
    presses: [],
    spots: [],
    aims: [{ at: 0, box: null }],
    steps: [],
    end: 0,
  };
  let t = START;
  let frame = 0;
  let hand: Point = device === "phone" ? { x: W / 2, y: H * 0.72 } : { x: W * 0.6, y: H * 0.68 };

  const next = (patch: Patch) => {
    film.patches.push(patch);
    frame += 1;
    return frame;
  };
  const fade = (at: number, patch?: Patch) => {
    if (patch) film.changes.push({ how: "fade", from: at, to: at + FADE, a: frame, b: next(patch) });
  };
  const aim = (at: number, box: Box | null) => film.aims.push({ at, box });
  /** Kursor berjalan ke sana lalu menekan. Waktunya maju sampai saat menekan. */
  const press = (box: Box, to = middle(box)) => {
    aim(t, box);
    const from = t + 180;
    film.hand.push({ from, to: from + HAND, a: hand, b: to });
    hand = to;
    t = from + HAND + 160;
    film.presses.push({ at: t, ...to });
  };

  steps.forEach((beats, index) => {
    const from = t;
    const time = reading(says[index] ?? "");
    let rest = from + 400;
    // Kalimatnya sempat terbaca sebelum kursornya bergerak.
    t += clamp(time * 0.3, 350, 1300);
    const looks = beats.filter((beat) => beat.do === "look").length;

    for (const beat of beats) {
      if (beat.do === "scroll") {
        const by = beat.by ?? 0;
        const last = film.aims.at(-1)!;
        if (last.box && !overlap(beat.box, last.box)) aim(t, null);
        if (!beat.img) continue;
        // Bergeser ke samping, misalnya deretan tab di HP.
        if (!by) {
          fade(t, beat.img);
          t += FADE + 120;
          continue;
        }
        const a = frame;
        const b = next(beat.img);
        // Hanya bagian yang benar-benar bergeser; bilah menu di atas dan bawah diam.
        const area = overlap(beat.box, [0, beat.img[2], W, beat.img[4]]) ?? beat.box;
        const to = t + clamp(450 + Math.abs(by) * 0.9, 600, 1200);
        film.changes.push({ how: "slide", from: t, to, a, b, area, by: clamp(by, -area[3], area[3]) });
        t = to + 120;
      } else if (beat.do === "look") {
        fade(t, beat.img);
        aim(t, beat.box);
        const hold = Math.max(1700, (time * 0.8) / looks);
        film.spots.push({ from: t + 250, to: t + 250 + hold, box: beat.box });
        rest = t + 250 + hold * 0.7;
        t += hold + 350;
      } else if (beat.do === "click") {
        press(beat.box);
        rest = t;
        fade(t + PRESS, beat.img);
        t += PRESS + FADE + 120;
        if (beat.to) aim(t - 200, beat.to);
        else if (beat.img && beat.img[3] * beat.img[4] > W * H * 0.4) aim(t - 200, null);
        t += 420;
      } else {
        // Di ujung kanan, supaya tulisannya tidak tertutup kursor.
        const [x, y, w, h] = beat.box;
        press(beat.box, { x: x + Math.max(w * 0.5, w - 34), y: y + Math.min(h / 2, 24) });
        fade(t + PRESS, beat.pre);
        t += PRESS + FADE + 60;
        if (beat.img) {
          const a = frame;
          const b = next(beat.img);
          const length = (beat.rows ?? []).reduce((sum, row) => sum + row[2], 0);
          const to = t + clamp(length * 9, 700, 2600);
          film.changes.push({ how: "type", from: t, to, a, b, field: beat.box, rows: beat.rows ?? [] });
          t = to;
        }
        rest = t;
        t += 480;
      }
    }
    t = Math.max(t, from + time) + 250;
    film.steps.push({ from, to: t, rest });
  });
  aim(t, null);
  film.end = t + 1400;
  const last = film.steps.at(-1);
  if (last) last.to = film.end;
  return film;
}

/* ---- kamera ---- */

/** Seluruh layar, dengan sedikit ruang di sekelilingnya. */
export const wholeView = ([W, H]: [number, number], aspect: number): View => ({
  x: W / 2,
  y: H / 2,
  w: Math.max(W * 1.05, H * 1.06 * aspect),
});

function closeUp(box: Box, { size, device }: Film, aspect: number): View {
  const whole = wholeView(size, aspect);
  const isPhone = device === "phone";
  // Layar HP sudah sempit: selebar layar saja, kecuali panggungnya juga tegak.
  const least = isPhone ? size[0] * (aspect < 0.75 ? 0.84 : 1.03) : 580;
  const w = Math.max(least, box[2] * (isPhone ? 1.1 : 1.4), box[3] * 1.3 * aspect);
  // Kalau bedanya cuma sedikit, lebih tenang tetap melihat semuanya.
  if (w > whole.w * 0.84) return whole;
  const h = w / aspect;
  const { x, y } = middle(box);
  const keep = (center: number, span: number, full: number) => {
    const edge = span * 0.03;
    return span > full + edge * 2 ? full / 2 : clamp(center, span / 2 - edge, full - span / 2 + edge);
  };
  return { x: keep(x, w, size[0]), y: keep(y, h, size[1]), w };
}

const isComfortable = (box: Box, view: View, aspect: number) => {
  const pad = view.w * 0.05;
  const h = view.w / aspect;
  return (
    box[0] >= view.x - view.w / 2 + pad &&
    box[0] + box[2] <= view.x + view.w / 2 - pad &&
    box[1] >= view.y - h / 2 + pad &&
    box[1] + box[3] <= view.y + h / 2 - pad
  );
};

export type Camera = (Span & { a: View; b: View })[];

/** Kamera hanya pindah kalau yang penting tidak lagi terlihat jelas. */
export function makeCamera(film: Film, aspect: number): Camera {
  const whole = wholeView(film.size, aspect);
  const camera: Camera = [];
  let now = whole;
  let free = 0;
  film.aims.forEach(({ at, box }, index) => {
    let goal = whole;
    if (box) {
      goal = closeUp(box, film, aspect);
      if (now.w < whole.w && goal.w > now.w * 0.72 && isComfortable(box, now, aspect)) return;
    } else {
      // Tidak usah menjauh kalau sesaat lagi mendekat lagi.
      const soon = film.aims[index + 1];
      if (soon?.box && soon.at - at < 500) return;
    }
    const far = Math.abs(goal.w - now.w) / whole.w + Math.hypot(goal.x - now.x, goal.y - now.y) / whole.w;
    if (far < 0.01) return;
    const from = Math.max(at, free);
    const to = from + clamp(700 + far * 700, 800, 1250);
    camera.push({ from, to, a: now, b: goal });
    now = goal;
    free = to;
  });
  return camera;
}

/* ---- keadaan pada satu saat ---- */

export const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const progress = ({ from, to }: Span, t: number) => clamp((t - from) / (to - from), 0, 1);

/** Yang terakhir sudah mulai pada saat `t`. */
const current = <T extends Span>(list: T[], t: number) => {
  let found: T | undefined;
  for (const item of list) {
    if (item.from > t) break;
    found = item;
  }
  return found;
};

export function viewAt(camera: Camera, whole: View, t: number): View {
  const move = current(camera, t);
  if (!move) return camera[0]?.a ?? whole;
  const p = ease(progress(move, t));
  const mix = (a: number, b: number) => a + (b - a) * p;
  return { x: mix(move.a.x, move.b.x), y: mix(move.a.y, move.b.y), w: mix(move.a.w, move.b.w) };
}

export const changeAt = (film: Film, t: number) => current(film.changes, t);

export function handAt(film: Film, t: number) {
  const move = current(film.hand, t);
  const press = film.presses.findLast((p) => p.at <= t);
  const since = press ? t - press.at : Infinity;
  if (!move) return { ...(film.hand[0]?.a ?? { x: 0, y: 0 }), since, isMoving: false };
  const p = ease(progress(move, t));
  const [dx, dy] = [move.b.x - move.a.x, move.b.y - move.a.y];
  // Sedikit melengkung, seperti tangan orang.
  const bend = Math.sin(p * Math.PI) * Math.min(36, Math.hypot(dx, dy) * 0.07);
  const length = Math.hypot(dx, dy) || 1;
  return {
    x: move.a.x + dx * p - (dy / length) * bend,
    y: move.a.y + dy * p + (dx / length) * bend,
    since,
    isMoving: t < (film.presses.find((press) => press.at >= move.to)?.at ?? move.to),
  };
}

export const spotAt = (film: Film, t: number) => {
  const spot = film.spots.find(({ from, to }) => t >= from && t <= to);
  return spot && { box: spot.box, strength: ease(clamp(Math.min(t - spot.from, spot.to - t) / 420, 0, 1)) };
};

export const stepAt = (film: Film, t: number) => {
  const index = film.steps.findIndex(({ to }) => t < to);
  return index < 0 ? film.steps.length - 1 : index;
};
