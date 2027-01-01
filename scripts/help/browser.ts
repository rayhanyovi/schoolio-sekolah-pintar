/* A small Chrome driver over the DevTools protocol, so recording needs no extra packages. */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Box, Device, Target } from "../../lib/help/types";

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export const SIZES: Record<Device, { w: number; h: number; scale: number }> = {
  desktop: { w: 1120, h: 700, scale: 2 },
  phone: { w: 390, h: 760, scale: 2 },
};

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Json = Record<string, unknown>;
type Cookie = { name: string; value: string; domain: string; path: string };
type Listener = (method: string, params: Json) => void;

export async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), "help-"));
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--hide-scrollbars",
      "--no-first-run",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--lang=id",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const address = await new Promise<string>((done) => {
    let text = "";
    chrome.stderr.on("data", (chunk) => {
      text += chunk;
      const found = text.match(/ws:\/\/\S+/);
      if (found) done(found[0]);
    });
  });
  const socket = new WebSocket(address);
  await new Promise((done) => (socket.onopen = done));

  let id = 0;
  const waiting = new Map<number, [(value: Json) => void, (error: Error) => void]>();
  const listeners = new Map<string, Listener>();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    if (!message.id) {
      listeners.get(message.sessionId)?.(message.method, message.params);
      return;
    }
    const answer = waiting.get(message.id);
    if (!answer) return;
    const [done, fail] = answer;
    waiting.delete(message.id);
    if (message.error) fail(new Error(message.error.message));
    else done(message.result);
  };
  const send = (method: string, params: Json = {}, sessionId?: string) =>
    new Promise<Json>((done, fail) => {
      const mine = ++id;
      // Chrome now and then never answers. Without a limit everything would wait with it.
      const limit = setTimeout(() => {
        waiting.delete(mine);
        fail(new Error(`Chrome tidak menjawab: ${method}`));
      }, 20_000);
      waiting.set(mine, [(value) => (clearTimeout(limit), done(value)), (error) => (clearTimeout(limit), fail(error))]);
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const close = async () => {
    const gone = new Promise((done) => chrome.once("exit", done));
    chrome.kill();
    const force = setTimeout(() => chrome.kill("SIGKILL"), 3000);
    await gone;
    clearTimeout(force);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };

  const openPage = async (device: Device, now: string, cookies: Cookie[] = []) => {
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
      browserContextId,
      newWindow: true,
    });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(
      (method, params) => send(method, params, sessionId as string),
      () => send("Storage.getCookies", { browserContextId }).then((r) => r.cookies as Cookie[]),
      () => send("Target.disposeBrowserContext", { browserContextId }).then(() => undefined),
      device,
    );
    listeners.set(sessionId as string, page.hear);
    if (cookies.length) await send("Storage.setCookies", { cookies, browserContextId });
    await page.start(now);
    return page;
  };
  return { openPage, close, kill: () => chrome.kill() };
}

/** Runs in the page: finds things the way a person would, by what they say. */
const IN_PAGE = `
window.__help = {
  norm: (text) => (text || "").replace(/\\s+/g, " ").trim(),
  seen: (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.pointerEvents !== "none"; },
  /* While a dialog is open, only what is in the top one counts. */
  root: () => { const all = [...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=listbox],[role=menu],[data-radix-popper-content-wrapper]')].filter(__help.seen); return all.at(-1); },
  find: (target) => {
    const { css, text, near } = typeof target === "string" ? { text: target } : target;
    const roots = [__help.root(), document].filter(Boolean);
    for (const root of roots) {
      let all = [...root.querySelectorAll(css || 'button,a,label,summary,[role=menuitem],[role=option],[role=tab],[role=checkbox],[role=switch]')].filter(__help.seen);
      if (near) all = all.filter((el) => __help.norm(el.closest(".list-row")?.innerText).includes(near));
      if (text) {
        const named = all.map((el) => [el, [__help.norm(el.innerText), __help.norm(el.getAttribute("aria-label")), __help.norm(el.title)]]);
        const by = (test) => named.filter(([, names]) => names.some(test)).map(([el]) => el);
        all = [by((n) => n === text), by((n) => n.startsWith(text)), by((n) => n.includes(text))].find((list) => list.length) || [];
      }
      if (all.length) return css && !text ? all[0] : all.sort((a, b) => a.innerText?.length - b.innerText?.length)[0];
    }
    return null;
  },
  box: (el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; },
  /* Scrolls el into the part of the screen that is free of bars. Returns what moved. */
  reveal: (el, atTop) => {
    let area = null, by = 0, box = null;
    /* A bar that stays in place does not move with the page behind it. */
    const stays = (node) => /fixed|sticky/.test(getComputedStyle(node).position);
    for (let p = el.parentElement, last = el; p && !stays(last); last = p, p = p.parentElement) {
      const isPage = p === document.documentElement;
      if (p.scrollHeight <= p.clientHeight + 1 || (!isPage && !/auto|scroll/.test(getComputedStyle(p).overflowY))) continue;
      const view = isPage ? { top: 0, bottom: innerHeight, left: 0, width: innerWidth } : p.getBoundingClientRect();
      const bar = document.querySelector(".tabbar"), inBar = !p.closest("[role=dialog],[role=listbox]") && bar && getComputedStyle(bar).display !== "none";
      const top = Math.max(0, view.top) + 12, bottom = Math.min(innerHeight, view.bottom) - (inBar ? bar.offsetHeight : 0) - 12;
      const r = el.getBoundingClientRect();
      const room = bottom - top;
      if (r.top >= top && r.bottom <= bottom) continue;
      if (atTop && r.top >= top && bottom - r.top >= Math.min(r.height, room) * 0.55) continue;
      const want = atTop || r.height > room ? top + 6 : top + (room - r.height) * 0.42;
      const before = p.scrollTop;
      p.scrollTop += r.top - want;
      const moved = p.scrollTop - before;
      if (moved && !area) { area = [Math.max(0, view.left), Math.max(0, view.top), view.width, Math.min(innerHeight, view.bottom) - Math.max(0, view.top)]; by = moved; }
    }
    /* Sideways too, as with a row of tabs on a phone. */
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      if (p.scrollWidth <= p.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(p).overflowX)) continue;
      const view = p.getBoundingClientRect(), r = el.getBoundingClientRect(), before = p.scrollLeft;
      if (r.left < view.left) p.scrollLeft += r.left - view.left - 12;
      else if (r.right > view.right && r.width < view.width) p.scrollLeft += r.right - view.right + 12;
      if (p.scrollLeft !== before && !area) { area = [view.left, view.top, view.width, view.height]; by = 0; }
    }
    return area && { area, by };
  },
  /* The lines of text in a field, so typing can be shown letter by letter. */
  rows: (el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), px = (v) => parseFloat(v) || 0;
    const x = r.x + px(s.paddingLeft) + px(s.borderLeftWidth), inner = r.width - px(s.paddingLeft) - px(s.paddingRight);
    const pen = document.createElement("canvas").getContext("2d"); pen.font = s.font;
    const wide = Math.min(inner, pen.measureText(el.type === "password" ? "\\u2022".repeat(el.value.length) : el.value).width + 8);
    if (el.tagName !== "TEXTAREA") return [[x, r.y, /date|time/.test(el.type) ? inner : wide, r.height]];
    /* The same text in a plain box of the same width wraps the same way. */
    const copy = document.createElement("div"), top = r.y + px(s.paddingTop) + px(s.borderTopWidth);
    copy.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;width:" + inner + "px";
    copy.style.font = s.font; copy.style.letterSpacing = s.letterSpacing; copy.textContent = el.value;
    document.body.append(copy);
    const range = document.createRange(); range.selectNodeContents(copy);
    const line = px(s.lineHeight) || px(s.fontSize) * 1.5, lines = new Map();
    for (const box of range.getClientRects()) lines.set(Math.round(box.top / line), Math.max(box.right, lines.get(Math.round(box.top / line)) || 0));
    copy.remove();
    return [...lines.values()].map((wide, i) => [x, top + i * line, Math.min(inner, wide + 8), line]).filter((row) => row[1] + line <= r.bottom);
  },
  state: () => [location.href, document.readyState, document.body?.innerText.length, document.querySelectorAll("*").length, document.querySelectorAll(".animate-pulse,[aria-busy=true]").length].join("|"),
  /* The address of the recording server means nothing to the viewer. */
  tidy: () => {
    const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) if (all.currentNode.data.includes(location.origin)) all.currentNode.data = all.currentNode.data.replaceAll(location.origin, "https://schoolio.sekolahmu.sch.id");
  },
  busy: () => /Sebentar\\.\\.\\.|Memuat|Menyimpan\\.\\.\\.|Mengirim\\.\\.\\.|Mengunggah\\.\\.\\./.test(document.body?.innerText || "") || document.querySelectorAll(".animate-pulse,[aria-busy=true]").length > 0,
};
`;

const CALM = `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important;scroll-behavior:auto!important}
nextjs-portal{display:none!important}`;

export class Page {
  private requests = new Set<string>();
  /** Something was written, so the database is no longer as it was. */
  isDirty = false;
  errors: string[] = [];

  constructor(
    private send: (method: string, params?: Json) => Promise<Json>,
    readonly cookies: () => Promise<Cookie[]>,
    readonly close: () => Promise<void>,
    readonly device: Device,
  ) {}

  hear: Listener = (method, params) => {
    const id = params.requestId as string;
    if (method === "Network.requestWillBeSent") {
      const { method: verb, url } = params.request as { method: string; url: string };
      if (url.startsWith("data:") || url.includes("/api/metrics")) return;
      this.requests.add(id);
      if (!/^(GET|HEAD|OPTIONS)$/.test(verb) && !/auth\/login/.test(url)) this.isDirty = true;
    } else if (method === "Network.loadingFinished" || method === "Network.loadingFailed") {
      this.requests.delete(id);
    } else if (method === "Network.responseReceived") {
      const { status, url } = params.response as { status: number; url: string };
      if (status >= 400) this.errors.push(`${status} ${url}`);
    } else if (method === "Runtime.exceptionThrown") {
      this.errors.push(JSON.stringify(params.exceptionDetails).slice(0, 300));
    }
  };

  async start(now: string) {
    const { w, h, scale } = SIZES[this.device];
    const isPhone = this.device === "phone";
    await Promise.all([
      this.send("Page.enable"),
      this.send("Network.enable"),
      this.send("Runtime.enable"),
      this.send("DOM.enable"),
      this.send("Emulation.setDeviceMetricsOverride", {
        width: w,
        height: h,
        deviceScaleFactor: scale,
        mobile: isPhone,
      }),
      this.send("Emulation.setLocaleOverride", { locale: "id-ID" }),
      this.send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-color-scheme", value: "light" },
          { name: "prefers-reduced-motion", value: "reduce" },
        ],
      }),
      isPhone && this.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }),
    ]);
    // The browser lives on the same sample school day as the server.
    await this.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(()=>{const R=Date,o=new R(${JSON.stringify(now)}).getTime()-R.now();window.Date=class extends R{constructor(...a){a.length?super(...a):super(R.now()+o)}static now(){return R.now()+o}}})();
${IN_PAGE}
addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent=${JSON.stringify(CALM)};document.head.append(s)});`,
    });
  }

  async eval<T>(expression: string): Promise<T> {
    const { result, exceptionDetails } = (await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })) as { result: { value: T }; exceptionDetails?: { exception?: { description?: string } } };
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? "page error");
    return result.value;
  }

  async goto(url: string) {
    await this.send("Page.navigate", { url });
    await this.settle();
  }

  /** Waits until nothing is loading and the page stopped changing. */
  async settle() {
    const end = Date.now() + 12_000;
    let last = "";
    let same = 0;
    await sleep(60);
    while (Date.now() < end && same < 3) {
      const [state, busy] = await this.eval<[string, boolean]>(
        "window.__help ? [__help.state(), __help.busy()] : ['', true]",
      ).catch(() => ["", true] as [string, boolean]);
      same = state && state === last && !busy && this.requests.size === 0 ? same + 1 : 0;
      last = state;
      await sleep(70);
    }
    // A window that is not in front may never draw a frame by itself, so it does not wait forever.
    await this.eval(
      "__help.tidy(); document.fonts.ready.then(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r(1))); setTimeout(r, 250, 1); }))",
    );
  }

  /** Waits for something to be there, then returns where it is. */
  async find(target: Target): Promise<Box> {
    const end = Date.now() + 7000;
    for (;;) {
      const box = await this.eval<Box | null>(
        `(() => { const el = __help.find(${JSON.stringify(target)}); return el && __help.box(el); })()`,
      );
      if (box) return box;
      if (Date.now() > end) {
        const near = await this.eval<string>(
          `[...(__help.root()||document).querySelectorAll('button,a,label,[role=option],[role=menuitem],h1,h2')].filter(__help.seen).map(e=>__help.norm(e.innerText)||e.getAttribute('aria-label')).slice(0,60).join(' | ')`,
        );
        throw new Error(`tidak ketemu: ${JSON.stringify(target)}\n      ada: ${near}`);
      }
      await sleep(120);
    }
  }

  reveal(target: Target, atTop = false) {
    return this.eval<{ area: Box; by: number } | null>(
      `__help.reveal(__help.find(${JSON.stringify(target)}), ${atTop})`,
    );
  }

  async press(x: number, y: number) {
    if (this.device === "phone") {
      await this.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await this.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      return;
    }
    const mouse = (type: string, more: Json = {}) =>
      this.send("Input.dispatchMouseEvent", { type, x, y, ...more });
    await mouse("mouseMoved");
    await mouse("mousePressed", { button: "left", clickCount: 1 });
    await mouse("mouseReleased", { button: "left", clickCount: 1 });
  }

  insert(text: string) {
    return this.send("Input.insertText", { text });
  }

  async chooseFile(target: Target, path: string) {
    const { result } = (await this.send("Runtime.evaluate", {
      expression: `(() => { const el = __help.find(${JSON.stringify(target)}); return el.matches("input") ? el : el.querySelector("input[type=file]"); })()`,
    })) as { result: { objectId: string } };
    await this.send("DOM.setFileInputFiles", { files: [path], objectId: result.objectId });
  }

  async photo() {
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    return Buffer.from(data as string, "base64");
  }
}
