/*
 * Records the guides in lib/help/guides by doing each step in the real app, with
 * the sample school. What it keeps per guide: the first screen, then only the
 * parts of the screen that changed, and where the cursor was. The player in
 * components/help turns that into a moving tutorial.
 *
 *   npx tsx scripts/help/record.ts [id ...] [--device=phone] [--workers=3]
 *
 * An id may be the start of one. With HELP_SHEETS set to a folder, it also writes
 * every screen of a recording on one sheet there, to check them at a glance.
 * See README.md here for what has to be running.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp"; // comes with next
import { DEMO_CATALOG } from "../../lib/demo-catalog";
import { PAGES } from "../../lib/help/guides";
import { forDevice, recordingKey } from "../../lib/help/recording";
import type { Action, Actor, Beat, Box, Device, Guide, Patch, Recording } from "../../lib/help/types";
import type { Role } from "../../lib/constants";
import { launchChrome, SIZES, type Page } from "./browser";
import { CALLS, SETUPS } from "./setups";
import { addClock, NOW, sql, Stage } from "./stage";

const OUT = "public/help";
const NOISE = 36;
const ACCOUNTS: Record<Exclude<Actor, null>, string> = {
  admin: "admin.sekolah",
  teacher: "guru.deni",
  firstday: "siswa.xmipa1.02",
  newcomer: "baru@contoh.sch.id",
  student: "siswa.xmipa1.01",
  parent: "ortu.xmipa1.01",
};
const ACTOR_OF: Record<Role, Exclude<Actor, null>> = {
  ADMIN: "admin",
  TEACHER: "teacher",
  STUDENT: "student",
  PARENT: "parent",
};

type Job = { key: string; guide: Guide; as: Actor; device: Device };
type Cookies = Awaited<ReturnType<Page["cookies"]>>;

const round = (box: Box) => box.map((n) => Math.round(n * 10) / 10) as Box;

/** Keeps the parts of the screen that changed since the last photo. */
class Film {
  /** What the player has on screen by now. */
  private shown: Buffer | null = null;
  private count = 0;
  private saving: Promise<void>[] = [];
  bytes = 0;
  sheets: Buffer[] = [];

  constructor(
    private folder: string,
    private page: Page,
  ) {}

  async snap(): Promise<Patch | undefined> {
    const { w, h, scale } = SIZES[this.page.device];
    const png = await this.page.photo();
    const now = await sharp(png).ensureAlpha().raw().toBuffer();
    const [W, H] = [w * scale, h * scale];
    let [x0, y0, x1, y1] = [0, 0, W, H];
    if (this.shown) {
      const { shown } = this;
      [x0, y0, x1, y1] = [W, H, 0, 0];
      for (let y = 0, i = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1, i += 4) {
          // Icons are drawn a shade differently now and then. That is no change.
          const gap =
            Math.abs(now[i] - shown[i]) + Math.abs(now[i + 1] - shown[i + 1]) + Math.abs(now[i + 2] - shown[i + 2]);
          if (gap <= NOISE) continue;
          if (x < x0) x0 = x;
          if (x >= x1) x1 = x + 1;
          if (y < y0) y0 = y;
          if (y >= y1) y1 = y + 1;
        }
      }
      if (x1 <= x0) return undefined;
      // On whole app pixels, so the patch lands exactly where it was.
      [x0, y0] = [x0, y0].map((n) => Math.floor(n / scale) * scale);
      [x1, y1] = [x1, y1].map((n) => Math.ceil(n / scale) * scale);
      for (let y = y0; y < y1; y += 1) now.copy(shown, (y * W + x0) * 4, (y * W + x0) * 4, (y * W + x1) * 4);
    } else {
      this.shown = now;
    }
    const name = `${this.count}.avif`;
    this.count += 1;
    this.saving.push(this.save(name, png, { left: x0, top: y0, width: x1 - x0, height: y1 - y0 }));
    this.sheets.push(await sharp(png).resize({ width: this.page.device === "phone" ? 260 : 560 }).png().toBuffer());
    return [name, x0 / scale, y0 / scale, (x1 - x0) / scale, (y1 - y0) / scale];
  }

  private async save(name: string, png: Buffer, part: sharp.Region) {
    const image = await sharp(png).extract(part).avif({ quality: 45, effort: 2 }).toBuffer();
    writeFileSync(join(this.folder, name), image);
    this.bytes += image.byteLength;
  }

  async finish() {
    await Promise.all(this.saving);
  }
}

const inView = ([x, y, w, h]: Box, device: Device): Box => {
  const size = SIZES[device];
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  return round([left, top, Math.min(size.w, x + w) - left, Math.min(size.h, y + h) - top]);
};

async function perform(act: Action, page: Page, film: Film, files: string): Promise<Beat[]> {
  const beats: Beat[] = [];
  const { device } = page;

  /** Brings it into view first, as a beat of its own. */
  const reach = async (target: Parameters<Page["find"]>[0], atTop = false) => {
    await page.find(target);
    const moved = await page.reveal(target, atTop);
    if (moved) {
      await page.settle();
      const img = await film.snap();
      if (img) beats.push({ do: "scroll", box: inView(moved.area, device), by: Math.round(moved.by), img });
    }
    return page.find(target);
  };
  /** The dialog or menu that is open now, for the camera to go to. */
  const opened = () =>
    page.eval<Box | null>("(() => { const el = __help.root(); return el ? __help.box(el) : null; })()");
  const after = async () => {
    const before = top;
    top = await opened();
    const img = await film.snap();
    return top && JSON.stringify(top) !== JSON.stringify(before) ? { img, to: inView(top, device) } : { img };
  };
  let top = await opened();
  const tap = async (target: Parameters<Page["find"]>[0]) => {
    const box = await reach(target);
    const shown = inView(box, device);
    await page.press(shown[0] + shown[2] / 2, shown[1] + shown[3] / 2);
    await page.settle();
    return shown;
  };

  if (act.do === "look") {
    const box = await reach(forDevice(act.on, device), true);
    beats.push({ do: "look", box: inView(box, device), img: await film.snap() });
  } else if (act.do === "click") {
    const box = await tap(forDevice(act.on, device));
    beats.push({ do: "click", box, ...(await after()) });
  } else if (act.do === "menu") {
    if (device === "desktop") {
      const box = await tap({ css: ".rail a", text: act.page });
      beats.push({ do: "click", box, ...(await after()) });
    } else {
      const isInBar = await page.eval<boolean>(
        `Boolean([...document.querySelectorAll(".tabbar > a")].find((a) => __help.norm(a.innerText) === ${JSON.stringify(act.page)}))`,
      );
      if (!isInBar) {
        const box = await tap({ css: ".tabbar button", text: "Menu" });
        beats.push({ do: "click", box, ...(await after()) });
      }
      const box = await tap({ css: isInBar ? ".tabbar a" : ".allmenu a", text: act.page });
      beats.push({ do: "click", box, ...(await after()) });
    }
  } else if (act.do === "pick") {
    const box = await tap(act.on);
    const option = { css: "[role=option]", text: act.option };
    await page.find(option);
    await page.reveal(option);
    await page.settle();
    beats.push({ do: "click", box, ...(await after()) });
    const choice = await tap(option);
    beats.push({ do: "click", box: choice, ...(await after()) });
  } else if (act.do === "file") {
    const box = inView(await reach(act.on), device);
    const path = join(files, act.name);
    writeFileSync(path, "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n" + "% contoh\n".repeat(21_000) + "trailer<</Root 1 0 R>>\n%%EOF\n");
    await page.chooseFile(act.on, path);
    await page.settle();
    beats.push({ do: "click", box, ...(await after()) });
  } else {
    const field = `__help.find(${JSON.stringify(act.on)})`;
    const box = await tap(act.on);
    const isNative = await page.eval<boolean>(`/date|time/.test(${field}.type || "")`);
    const set = (value: string) =>
      page.eval(
        `(() => { const el = ${field}; const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); el.focus(); })()`,
      );
    if (!isNative && (await page.eval<string>(`${field}.value`))) await set("");
    await page.settle();
    const pre = await film.snap();
    if (isNative) await set(act.text);
    else await page.insert(act.text);
    await page.settle();
    const rows = (await page.eval<Box[]>(`__help.rows(${field})`)).map(round);
    beats.push({ do: "type", box, pre, img: await film.snap(), rows });
  }
  return beats;
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
  const wanted = args.filter((a) => !a.startsWith("--"));
  const devices = option("device") ? [option("device") as Device] : (["desktop", "phone"] as const);

  const jobs: Job[] = PAGES.flatMap((page) =>
    page.guides.flatMap((guide) => {
      const roles = guide.perRole ? (guide.roles ?? page.roles ?? (Object.keys(ACTOR_OF) as Role[])) : [undefined];
      return roles.flatMap((role) =>
        devices.map((device) => ({
          key: recordingKey(guide, role),
          guide,
          as: role ? ACTOR_OF[role] : guide.as,
          device,
        })),
      );
    }),
  ).filter((job) => !wanted.length || wanted.some((id) => job.key.startsWith(id)));
  console.log(`${jobs.length} rekaman`);

  addClock();
  sharp.concurrency(2);
  const files = mkdtempSync(join(tmpdir(), "help-files-"));
  const sheets = process.env.HELP_SHEETS;
  if (sheets) mkdirSync(sheets, { recursive: true });
  const chrome = await launchChrome();
  const signedIn = new Map<string, Promise<Cookies>>();
  const failed: string[] = [];
  let total = 0;

  /** Does something through the app's own API, as that account. */
  const call = async (actor: Exclude<Actor, null>, stage: Stage, url: string, body: object) => {
    const page = await chrome.openPage("desktop", NOW, await signIn(actor, stage));
    await page.goto(`${stage.url}/dashboard`);
    const status = await page.eval<number>(
      `fetch(${JSON.stringify(url)}, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": document.cookie.match(/schoolio_csrf=([a-f0-9]+)/)?.[1] ?? "" }, body: ${JSON.stringify(JSON.stringify(body))} }).then((r) => r.status)`,
    );
    await page.close();
    stage.spoil();
    if (status >= 400) throw new Error(`${url}: ${status}`);
  };

  const signIn = (actor: Exclude<Actor, null>, stage: Stage) => {
    const identifier = ACCOUNTS[actor];
    const known = signedIn.get(identifier);
    if (known) return known;
    const work = (async () => {
      const page = await chrome.openPage("desktop", NOW);
      await page.goto(`${stage.url}/auth`);
      const status = await page.eval<number>(
        `fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": document.cookie.match(/schoolio_csrf=([a-f0-9]+)/)?.[1] ?? "" }, body: ${JSON.stringify(
          JSON.stringify({ identifier, password: DEMO_CATALOG.password }),
        )} }).then((r) => r.status)`,
      );
      if (status !== 200) throw new Error(`masuk sebagai ${identifier}: ${status}`);
      const cookies = await page.cookies();
      await page.close();
      return cookies;
    })();
    signedIn.set(identifier, work);
    return work;
  };

  const record = async (job: Job, stage: Stage, isLastTry = false): Promise<void> => {
    const { guide, key, device } = job;
    await stage.ready(guide.only ?? "self_host", SETUPS[guide.id]);
    const before = CALLS[guide.id]?.((text) => sql(stage.db, text));
    if (before) await call(before.as, stage, before.url, before.body);
    const cookies = job.as ? await signIn(job.as, stage) : [];
    const page = await chrome.openPage(device, NOW, cookies);
    const folder = join(OUT, key, device);
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const film = new Film(folder, page);
    let again = false;
    try {
      await page.goto(stage.url + guide.at);
      const first = await film.snap();
      const steps: Beat[][] = [];
      for (const [index, { acts }] of guide.steps.entries()) {
        const beats: Beat[] = [];
        for (const act of acts) {
          if (act.for && act.for !== device) continue;
          try {
            beats.push(...(await perform(act, page, film, files)));
          } catch (error) {
            throw new Error(`langkah ${index + 1}: ${(error as Error).message}`);
          }
        }
        steps.push(beats);
      }
      await film.finish();
      const { w, h } = SIZES[device];
      const recording: Recording = { size: [w, h], first: first![0], steps };
      writeFileSync(join(folder, "tour.json"), JSON.stringify(recording));
      total += film.bytes;
      const bad = page.errors.filter((e) => !/favicon/.test(e));
      console.log(`  ${key} ${device}  ${film.sheets.length} gambar, ${Math.round(film.bytes / 1024)} KB${bad.length ? `  ! ${bad[0]}` : ""}`);
    } catch (error) {
      await film.finish().catch(() => undefined);
      rmSync(folder, { recursive: true, force: true });
      const last = await page.photo().catch(() => null);
      if (last) film.sheets.push(await sharp(last).resize({ width: 560 }).png().toBuffer());
      again = !isLastTry;
      if (!again) failed.push(`${key} ${device}: ${(error as Error).message}`);
      console.log(`  ${again ? "diulang" : "GAGAL"} ${key} ${device}: ${(error as Error).message}`);
    } finally {
      if (sheets && film.sheets.length) await contactSheet(film.sheets, join(sheets, `${key}-${device}.png`));
      if (page.isDirty) stage.spoil();
      await page.close().catch(() => undefined);
    }
    if (again) await record(job, stage, true);
  };

  const quit = () => {
    stages.forEach((stage) => stage.kill());
    chrome.kill();
    process.exit(1);
  };
  process.once("SIGTERM", quit).once("SIGINT", quit);
  const stages: Stage[] = Array.from({ length: Math.min(Number(option("workers") ?? 3), jobs.length) }, (_, i) => new Stage(i));
  // The self-hosted ones first, so a stage seldom has to change its mode.
  const turn = ({ guide }: Job) => ["self_host", "saas", "demo"].indexOf(guide.only ?? "self_host");
  const queue = [...jobs].sort((a, b) => turn(a) - turn(b));
  try {
    await Promise.all(
      stages.map(async (stage) => {
        for (let job = queue.shift(); job; job = queue.shift()) await record(job, stage);
      }),
    );
  } finally {
    await chrome.close();
    await Promise.all(stages.map((stage) => stage.close()));
    rmSync(files, { recursive: true, force: true });
  }
  console.log(`${(total / 1024 / 1024).toFixed(1)} MB, ${failed.length} gagal`);
  failed.forEach((line) => console.log("-", line));
  process.exit(failed.length ? 1 : 0);
}

/** Every screen of one recording next to each other, to check them at a glance. */
async function contactSheet(images: Buffer[], path: string) {
  const sizes = await Promise.all(images.map((image) => sharp(image).metadata()));
  const [w, h] = [Math.max(...sizes.map((s) => s.width!)), Math.max(...sizes.map((s) => s.height!))];
  const across = Math.min(images.length, w > 300 ? 3 : 6);
  await sharp({
    create: { width: across * (w + 8), height: Math.ceil(images.length / across) * (h + 8), channels: 3, background: "#888" },
  })
    .composite(images.map((input, i) => ({ input, left: (i % across) * (w + 8) + 4, top: Math.floor(i / across) * (h + 8) + 4 })))
    .png({ palette: true })
    .toFile(path);
}

void main();
