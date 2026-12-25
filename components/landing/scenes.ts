import { GRADE_PARTS, MARKS, QUESTIONS } from "./content";

/*
 * Plays the landing's demos. Each scene holds the screen while the visitor
 * scrolls through it, and its demo follows the scroll. As soon as somebody
 * clicks or drags, that demo is theirs; it picks up again further down.
 *
 * The page never re-renders, so this writes to the DOM directly. All markup
 * set through innerHTML below comes from constants, never from user input.
 */

type Point = [number, number];
type SceneName =
  | "ask"
  | "office"
  | "reg"
  | "home"
  | "grade"
  | "rest"
  | "setup";
type Player = (arriving: number, playing: number, stage: HTMLElement) => void;

const MOTION = "(prefers-reduced-motion:no-preference) and (min-height:520px)";
const PORTRAIT = "(max-aspect-ratio:1/1)";

const clamp = (v: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, v));
/** Where p sits between a and b, as 0 to 1. */
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The point on a path of [progress, point] stops. */
const along = (p: number, stops: [number, Point][]): Point => {
  for (let i = 1; i < stops.length; i++) {
    const [from, a] = stops[i - 1];
    const [to, b] = stops[i];
    if (p <= to) {
      const t = ease(seg(p, from, to));
      return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    }
  }
  return stops[stops.length - 1][1];
};

/** Centre of el, measured from box and ignoring transforms. */
const centre = (el: HTMLElement, box: HTMLElement): Point => {
  let x = el.offsetWidth / 2;
  let y = el.offsetHeight / 2;
  let node: HTMLElement | null = el;
  while (node && node !== box) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return [x, y];
};

/** Restarts the CSS animation behind a class. */
const replay = (el: Element, name: string) => {
  el.classList.remove(name);
  el.getBoundingClientRect();
  el.classList.add(name);
};

const icon = (d: string) =>
  `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="${d}"/></svg>`;

export function mountLanding(root: HTMLElement): () => void {
  const $ = <T extends Element | null = HTMLElement>(
    selector: string,
    from: ParentNode = root,
  ) => from.querySelector(selector) as T;
  const $$ = <T extends Element = HTMLElement>(
    selector: string,
    from: ParentNode = root,
  ) => [...from.querySelectorAll<T>(selector)];

  const life = new AbortController();
  const { signal } = life;
  const portrait = matchMedia(PORTRAIT);
  const motion = matchMedia(MOTION);

  /* ---- who is in charge of a demo: the scroll, or the visitor ---- */
  const progress: Partial<Record<SceneName, number>> = {};
  const heldAt: Partial<Record<SceneName, number>> = {};
  const lastStep: Partial<Record<SceneName, number>> = {};
  const hold = (name: SceneName) => {
    heldAt[name] = progress[name] ?? 0;
  };
  const followsScroll = (name: SceneName) => {
    const at = heldAt[name];
    if (at !== undefined && Math.abs((progress[name] ?? 0) - at) > 0.14) {
      delete heldAt[name];
    }
    return heldAt[name] === undefined;
  };
  /** Runs `enter` only when the demo reaches a new step. */
  const step = (name: SceneName, k: number, enter: (k: number) => void) => {
    if (lastStep[name] === k) return;
    lastStep[name] = k;
    enter(k);
  };

  /* ---- the named cursors ---- */
  const place = (cursor: HTMLElement, [x, y]: Point) => {
    cursor.style.transform = `translate(${x}px,${y}px)`;
    const box = cursor.parentElement as HTMLElement;
    // Near the right edge the name flips to the other side.
    cursor.classList.toggle(
      "fl",
      cursor.id !== "c4" && x > box.offsetWidth * 0.78,
    );
  };
  const press = (cursor: HTMLElement) => {
    replay(cursor, "tap");
    setTimeout(() => cursor.classList.remove("tap"), 260);
  };

  /** Puts one person in another pose; 0 is the usual portrait. */
  const pose = (cast: HTMLElement, i: number) => {
    const next = cast.children[i];
    const now = $(".on", cast);
    if (!next || next === now) return;
    now.classList.remove("on", "hop");
    next.classList.add("on", "hop");
  };

  /* ---- ask anyone ---- */
  const questionText = $("#q");
  const bubble = $(".q");
  const people = $$(".who");
  const four = $(".four");
  let asked = 0;
  const ask = (i: number) => {
    if (i === asked) return;
    asked = i;
    const { ask: text, answer, says } = QUESTIONS[i];
    questionText.textContent = text;
    replay(bubble, "re");
    $$(".say").forEach((say, k) => {
      $("b", say).textContent = answer;
      $("span", say).textContent = says[k];
      replay(say, "re");
    });
    people.forEach((person) => pose($(".cast", person), i));
  };
  bubble.addEventListener(
    "click",
    () => {
      hold("ask");
      questionText.setAttribute("aria-live", "polite");
      ask((asked + 1) % QUESTIONS.length);
    },
    { signal },
  );

  /* ---- the timetable ---- */
  const tile = $("#tile");
  const message = $("#msg");
  const sheet = $(".sheet");
  const admin = $(".man");
  const adminCursor = $("#c1");
  const slots = $$("button.sl");
  const clashSlot = slots.find((s) =>
    s.dataset.w?.startsWith("Lab 1"),
  ) as HTMLElement;
  const freeSlot = slots.find((s) => !s.dataset.w) as HTMLElement;
  const emptySlots = () =>
    slots.forEach((slot) => {
      slot.classList.remove("put", "bad");
      slot.textContent = slot.dataset.s = "";
    });
  const resetTimetable = () => {
    emptySlots();
    message.className = "";
    message.textContent = "Drag Chemistry to an empty slot.";
    tile.style.opacity = "1";
    pose(admin, 0);
  };
  const drop = (slot: HTMLElement) => {
    emptySlots();
    const clash = slot.dataset.w;
    message.className = clash ? "no" : "";
    slot.getBoundingClientRect();
    slot.classList.add(clash ? "bad" : "put");
    slot.textContent = clash ? "Taken" : "Chemistry";
    slot.dataset.s = clash ? "Taken" : "Chem";
    message.textContent = clash
      ? `Not saved. ${clash}`
      : "Saved. Everyone’s free, and so is Lab 1.";
    tile.style.opacity = clash ? "1" : "0";
    pose(admin, clash ? 1 : 2);
  };
  /** After a visitor's own drop the tile stays around for another go. */
  const dropByHand = (slot: HTMLElement) => {
    drop(slot);
    tile.style.opacity = slot.dataset.w ? "1" : ".35";
  };
  slots.forEach((slot) =>
    slot.addEventListener(
      "click",
      () => {
        hold("office");
        tile.style.translate = "";
        dropByHand(slot);
      },
      { signal },
    ),
  );
  let dragFrom: Point | null = null;
  let hovered: HTMLElement | undefined;
  tile.addEventListener(
    "pointerdown",
    (e) => {
      hold("office");
      resetTimetable();
      tile.style.translate = "";
      dragFrom = [e.clientX, e.clientY];
      tile.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  tile.addEventListener(
    "pointermove",
    (e) => {
      if (!dragFrom) return;
      tile.classList.add("go");
      tile.style.translate = `${e.clientX - dragFrom[0]}px ${e.clientY - dragFrom[1]}px`;
      hovered?.classList.remove("over");
      hovered = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((el) => el.matches("button.sl")) as HTMLElement | undefined;
      hovered?.classList.add("over");
    },
    { signal },
  );
  const letGo = (dropped: boolean) => {
    dragFrom = null;
    tile.classList.remove("go");
    tile.style.translate = "";
    hovered?.classList.remove("over");
    if (hovered && dropped) dropByHand(hovered);
    hovered = undefined;
  };
  tile.addEventListener("pointerup", () => letGo(true), { signal });
  tile.addEventListener("pointercancel", () => letGo(false), { signal });
  tile.addEventListener(
    "click",
    () => {
      if (!slots.some((slot) => slot.matches(".put,.bad"))) {
        message.textContent = "Now tap an empty slot.";
      }
    },
    { signal },
  );
  resetTimetable();

  /* ---- the register and the parent's phone ---- */
  const screen = $("#scr");
  const count = $("#cnt");
  const clipboard = $(".clip");
  const teacher = $(".hl .t");
  const parent = $(".hr .p");
  const teacherCursor = $("#c2");
  const rakaMark = $(".me .st");
  const marks: Record<string, number> = {};
  let registerReady = false;
  const setMark = (button: HTMLElement, i: number) => {
    const name = button.dataset.n ?? "";
    const mark = MARKS[i];
    marks[name] = i;
    button.style.setProperty("--b", `var(${mark.color})`);
    button.innerHTML = icon(mark.icon) + mark.label;
    button.setAttribute("aria-label", `${name}: ${mark.label}. Tap to change`);
    const here = Object.values(marks).filter((m) => m === 0).length;
    const isRaka = name === "Raka";
    count.textContent = `${here} of 5 here. ${
      isRaka && registerReady
        ? `Raka’s mum now sees “${mark.phone}”`
        : "Tap Raka’s mark and watch the phone."
    }`;
    if (!isRaka) return;
    screen.style.setProperty("--b", `var(${mark.color})`);
    screen.innerHTML = `<p>Raka, today</p>${icon(mark.icon)}<div class="d">${mark.phone}</div><p>${mark.note}</p><small>She only ever sees Raka, never anyone else’s child.</small>`;
    replay(screen, "hit");
    pose(teacher, mark.pose);
    pose(parent, mark.pose);
  };
  $$(".st").forEach((button) => {
    setMark(button, 0);
    button.addEventListener(
      "click",
      () => {
        hold("reg");
        setMark(button, (marks[button.dataset.n ?? ""] + 1) % MARKS.length);
      },
      { signal },
    );
  });
  registerReady = true;

  /* ---- the notebook ---- */
  const notebook = $(".book");
  const paper = $("#pg");
  const tabs = $$("#tabs button");
  const student = $(".boy");
  const studentCursor = $("#c3");
  let handedIn = false;
  let openTab = 0;
  let handInAt: Point = [0, 0];
  const row = (title: string, detail: string, extra = "") =>
    `<li><div><b>${title}</b>${detail}</div>${extra}</li>`;
  const score = (n: number) => `<span class="mark">${n}</span>`;
  const pages = (): string[] => [
    (handedIn
      ? ""
      : row(
          "History essay",
          "Due Friday. Five hundred words.",
          '<button type="button" class="hand">Hand it in</button>',
        )) +
      row("Chemistry quiz", "Due Monday. Ten questions.") +
      row("Art project", "Due 4 November. Upload a photo.") +
      row("Biology reading", "Unit 4. Before Thursday’s lesson."),
    (handedIn
      ? row("History essay", "Handed in just now. Two days early, for once.")
      : "") +
      row("Biology report", "Handed in on Tuesday. Not marked yet.") +
      row("Physics worksheet", "Handed in on Monday. Not marked yet."),
    (handedIn ? row("History essay", "“A very good ending.”", score(87)) : "") +
      row("Maths homework", "“Tidy working. Keep it up.”", score(92)) +
      row("English quiz", "“Check your past tense.”", score(78)),
  ];
  const showPage = () => {
    pose(student, handedIn ? openTab : 0);
    paper.style.setProperty("--b", tabs[openTab].style.getPropertyValue("--b"));
    paper.innerHTML = `<ul>${pages()[openTab]}</ul>`;
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === openTab));
      tab.tabIndex = i === openTab ? 0 : -1;
    });
  };
  const openByHand = (i: number, focus: boolean) => {
    hold("home");
    openTab = i;
    showPage();
    if (focus) tabs[i].focus({ preventScroll: true });
  };
  paper.addEventListener(
    "click",
    (e) => {
      if (!(e.target as Element).closest(".hand")) return;
      handedIn = true;
      openByHand(1, true);
    },
    { signal },
  );
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => openByHand(i, false), { signal });
    tab.addEventListener(
      "keydown",
      (e) => {
        const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: 2, ArrowLeft: 2 }[
          e.key
        ];
        if (!by) return;
        e.preventDefault();
        openByHand((i + by) % tabs.length, true);
      },
      { signal },
    );
  });
  showPage();

  /* ---- the pencil: length is weight, the total is the real weighted sum ---- */
  const MIN_WEIGHT = 12;
  const weights = [20, 20, 40, 20];
  const pencil = $(".long");
  const pencilBody = $("#body");
  const total = $("#sum");
  pencilBody.innerHTML =
    GRADE_PARTS.map(
      (part) =>
        `<div class="seg" style="--b:var(${part.color})"><b>${part.label}</b><span>scored ${part.score}</span><i></i></div>`,
    ).join("") +
    [0, 1, 2]
      .map(
        (i) =>
          `<button type="button" class="grip" role="slider" aria-valuemin="${MIN_WEIGHT}" aria-label="Weight of ${GRADE_PARTS[i].label} against ${GRADE_PARTS[i + 1].label}"></button>`,
      )
      .join("") +
    `<div class="cur" id="c4" aria-hidden="true">${teacherCursor.innerHTML}</div>`;
  const segments = $$(".seg", pencilBody);
  const grips = $$(".grip", pencilBody);
  const gradeCursor = $("#c4");
  const paintPencil = () => {
    let x = 0;
    segments.forEach((segment, i) => {
      const weight = weights[i];
      segment.style.setProperty("--w", String(weight));
      $("i", segment).textContent = `${Math.round(weight)}%`;
      x += weight;
      const grip = grips[i];
      if (!grip) return;
      const next = weights[i + 1];
      grip.style.setProperty("--x", String(x));
      grip.setAttribute("aria-valuenow", String(Math.round(weight)));
      grip.setAttribute(
        "aria-valuemax",
        String(Math.round(weight + next - MIN_WEIGHT)),
      );
      grip.setAttribute(
        "aria-valuetext",
        `${GRADE_PARTS[i].label} ${Math.round(weight)}%, ${GRADE_PARTS[i + 1].label} ${Math.round(next)}%`,
      );
    });
    total.textContent = (
      GRADE_PARTS.reduce((sum, part, i) => sum + part.score * weights[i], 0) /
      100
    ).toFixed(1);
  };
  const setWeight = (i: number, value: number) => {
    const both = weights[i] + weights[i + 1];
    weights[i] = clamp(Math.round(value), MIN_WEIGHT, both - MIN_WEIGHT);
    weights[i + 1] = both - weights[i];
    paintPencil();
  };
  grips.forEach((grip, i) => {
    grip.addEventListener(
      "pointerdown",
      (e) => {
        hold("grade");
        grip.setPointerCapture(e.pointerId);
        e.preventDefault();
        grip.focus({ preventScroll: true });
      },
      { signal },
    );
    grip.addEventListener(
      "pointermove",
      (e) => {
        if (!grip.hasPointerCapture(e.pointerId)) return;
        hold("grade");
        const box = pencilBody.getBoundingClientRect();
        const at = portrait.matches
          ? (e.clientY - box.top) / box.height
          : (e.clientX - box.left) / box.width;
        const before = weights.slice(0, i).reduce((a, b) => a + b, 0);
        setWeight(i, at * 100 - before);
      },
      { signal },
    );
    grip.addEventListener(
      "keydown",
      (e) => {
        const by = {
          ArrowRight: 1,
          ArrowDown: 1,
          ArrowLeft: -1,
          ArrowUp: -1,
        }[e.key];
        if (!by) return;
        e.preventDefault();
        hold("grade");
        setWeight(i, weights[i] + by * (e.shiftKey ? 5 : 1));
      },
      { signal },
    );
  });
  paintPencil();
  const turnPencilTip = () =>
    $<SVGGElement>("#tipg").setAttribute(
      "transform",
      portrait.matches ? "matrix(0 1 1 0 0 0)" : "",
    );

  /* ---- what each scene does while arriving and playing (both 0 to 1) ---- */
  const leftHalf = $(".hl");
  const rightHalf = $(".hr");
  const scribble = $<SVGPathElement>("#zig");
  const nib = $<SVGSVGElement>(".nib");
  const night = $(".bgf");
  const nightTitle = $(".rc h2");
  const items = $$(".it");
  const stairs = $$(".stairs li");
  const climber = $(".climb");
  /** Where the circle that reveals the grades scene grows from. */
  let revealFrom: Point | null = null;

  const PLAY: Record<SceneName, Player> = {
    ask(_, playing) {
      const box = four.getBoundingClientRect();
      const shown = (innerHeight - box.top) / (box.height * 0.95);
      people.forEach((person, i) =>
        person.style.setProperty(
          "--up",
          (1 - easeOut(clamp(shown * 1.25 - i * 0.1))).toFixed(3),
        ),
      );
      bubble.style.setProperty(
        "--up",
        (1 - easeOut(clamp((shown - 0.35) * 1.7))).toFixed(3),
      );
      if (followsScroll("ask")) {
        step("ask", playing < 0.33 ? 0 : playing < 0.67 ? 1 : 2, ask);
      }
    },

    office(_, playing) {
      const auto = followsScroll("office");
      adminCursor.style.opacity = auto ? "1" : "0";
      if (!auto) return;
      const start = centre(tile, sheet);
      const to = (slot: HTMLElement): Point => {
        const [x, y] = centre(slot, sheet);
        return [x - start[0], y - start[1]];
      };
      const [x, y] = along(playing, [
        [0, [0, 0]],
        [0.1, [0, 0]],
        [0.34, to(clashSlot)],
        [0.52, to(clashSlot)],
        [0.76, to(freeSlot)],
        [1, to(freeSlot)],
      ]);
      tile.style.translate = `${x}px ${y}px`;
      place(adminCursor, [
        start[0] + x + tile.offsetWidth * 0.16,
        start[1] + y + tile.offsetHeight * 0.1,
      ]);
      const k = playing < 0.36 ? 0 : playing < 0.54 ? 1 : playing < 0.78 ? 2 : 3;
      step("office", k, () => {
        if (k === 1) drop(clashSlot);
        else if (k === 3) drop(freeSlot);
        else resetTimetable();
        if (k % 2) press(adminCursor);
        if (k === 1) tile.style.opacity = "0";
      });
    },

    reg(arriving, playing) {
      const away = (1 - easeOut(arriving)) * (portrait.matches ? 101 : 56);
      leftHalf.style.translate = `${-away}% 0`;
      rightHalf.style.translate = `${away}% 0`;
      const auto = followsScroll("reg");
      teacherCursor.style.opacity = auto ? "1" : "0";
      if (!auto) return;
      const [x, y] = centre(rakaMark, clipboard);
      place(
        teacherCursor,
        along(playing, [
          [
            0,
            [
              x - clipboard.offsetWidth * 0.42,
              y + clipboard.offsetHeight * 0.3,
            ],
          ],
          [0.2, [x, y + 4]],
          [1, [x, y + 4]],
        ]),
      );
      // Here, sick, absent, and here again.
      const k = playing < 0.24 ? 0 : playing < 0.5 ? 1 : playing < 0.74 ? 2 : 3;
      step("reg", k, () => {
        setMark(rakaMark, [0, 1, 3, 0][k]);
        if (playing > 0.2) press(teacherCursor);
      });
    },

    home(arriving, playing, stage) {
      const fold = (1 - arriving) ** 2;
      stage.style.transform =
        arriving < 1 ? `perspective(180vh) rotateX(${fold * 82}deg)` : "";
      stage.style.transformOrigin = "50% 0";
      const auto = followsScroll("home");
      studentCursor.style.opacity = auto ? "1" : "0";
      if (!auto) return;
      step("home", playing < 0.3 ? 0 : playing < 0.68 ? 1 : 2, (k) => {
        handedIn = k > 0;
        openTab = k;
        showPage();
        if (k) press(studentCursor);
      });
      const button = $<HTMLElement | null>(".hand");
      if (button) handInAt = centre(button, notebook);
      const [tabX, tabY] = centre(tabs[2], notebook);
      const lastTab: Point = [tabX - 10, tabY];
      place(
        studentCursor,
        along(playing, [
          [0, [notebook.offsetWidth * 0.4, notebook.offsetHeight * 0.8]],
          [0.26, handInAt],
          [0.4, handInAt],
          [0.64, lastTab],
          [1, lastTab],
        ]),
      );
    },

    grade(arriving, playing, stage) {
      if (arriving > 0 && arriving < 1) {
        if (!revealFrom) {
          // Grow out of Raka's mark in the notebook, when it is on screen.
          const mark = $<HTMLElement | null>(".mark")?.getBoundingClientRect();
          if (mark) {
            revealFrom = [
              mark.x + mark.width / 2,
              mark.y + mark.height / 2,
            ];
          }
        }
        const [x, y] = revealFrom ?? [innerWidth * 0.7, innerHeight * 0.6];
        const radius = ease(arriving) * Math.hypot(innerWidth, innerHeight);
        stage.style.clipPath = `circle(${radius}px at ${x}px ${y}px)`;
      } else {
        stage.style.clipPath = "";
        if (arriving <= 0) revealFrom = null;
      }
      const away = 1 - easeOut(seg(arriving, 0.35, 1));
      pencil.style.translate = portrait.matches
        ? `0 ${away * 60}%`
        : `${-away * 70}% 0`;
      const auto = followsScroll("grade");
      gradeCursor.style.opacity = auto ? "1" : "0";
      if (!auto) return;
      const first = ease(seg(playing, 0.1, 0.48));
      const second = ease(seg(playing, 0.58, 0.92));
      const by = portrait.matches ? 3 : 6;
      weights[0] = 20 + by * second;
      weights[1] = 20 - by * second;
      weights[2] = 40 - 20 * first;
      weights[3] = 20 + 20 * first;
      paintPencil();
      const over = ease(seg(playing, 0.48, 0.58));
      const [ax, ay] = centre(grips[2], pencilBody);
      const [bx, by2] = centre(grips[0], pencilBody);
      place(gradeCursor, [
        mix(ax, bx, over) + (portrait.matches ? 30 : 0),
        mix(ay, by2, over) + (portrait.matches ? 0 : 20),
      ]);
    },

    rest(arriving, playing) {
      const drawn = clamp(arriving / 0.92);
      scribble.style.strokeDashoffset = String(1 - drawn);
      night.style.opacity = arriving >= 1 ? "1" : "0";
      const tip = scribble.getPointAtLength(scribble.getTotalLength() * drawn);
      nib.style.transform = `translate(${(tip.x / 100) * innerWidth}px,${(tip.y / 100) * innerHeight - 30}px) rotate(-24deg)`;
      nib.style.transformOrigin = "0 50%";
      nib.style.opacity = arriving >= 1 ? "0" : "1";
      nightTitle.style.translate = `0 ${(1 - easeOut(seg(arriving, 0.75, 1))) * 40}vh`;
      nightTitle.style.opacity = String(seg(arriving, 0.72, 0.95));
      items.forEach((item, i) => {
        const away = 1 - easeOut(seg(playing, i * 0.17, i * 0.17 + 0.36));
        item.style.translate = `0 ${away * 85}vh`;
        item.style.rotate = `${away * (i % 2 ? 16 : -16)}deg`;
      });
    },

    setup(_, playing) {
      stairs.forEach((stair, i) => {
        const away =
          1 - easeOut(seg(playing, i * 0.26 - 0.14, i * 0.26 + 0.22));
        stair.style.translate = portrait.matches
          ? `${away * 105}% 0`
          : `0 ${away * 102}%`;
      });
      const climbed = easeOut(seg(playing, 0.72, 0.96));
      climber.style.translate = `0 ${(1 - climbed) * 105}%`;
      climber.style.opacity = climbed ? "1" : "0";
    },
  };

  /* ---- scrolling ---- */
  const scenes = $$(".sc").map((el) => {
    const length = (name: string) =>
      Number(el.style.getPropertyValue(name)) || 0;
    return {
      el,
      name: el.dataset.s as SceneName,
      stage: $(".stage", el),
      inner: $<HTMLElement | null>(".in", el),
      arrive: length("--a"),
      play: length("--b"),
      leave: length("--c"),
      top: 0,
      /** -1 or 1 once the scene is settled well below or above the screen. */
      away: 0 as -1 | 0 | 1 | null,
    };
  });
  // One large-viewport height, which stays put while phone toolbars move.
  const ruler = document.createElement("div");
  ruler.style.cssText =
    "position:absolute;top:0;height:100lvh;width:0;visibility:hidden";
  root.append(ruler);

  let screenHeight = 1;
  let smoothY = scrollY;
  let queued = 0;
  const measure = () => {
    screenHeight = ruler.offsetHeight || innerHeight;
    scenes.forEach((scene) => {
      scene.top = scene.el.getBoundingClientRect().top + scrollY;
    });
  };
  const draw = () => {
    queued = 0;
    const y = scrollY;
    const gap = y - smoothY;
    smoothY =
      Math.abs(gap) > screenHeight * 1.3 || Math.abs(gap) < 0.5
        ? y
        : smoothY + gap * 0.24;
    scenes.forEach((scene) => {
      const { arrive, play, leave, name, stage, inner } = scene;
      const t = (y - scene.top) / screenHeight;
      const away =
        t < -1.1 ? -1 : t > 1 + arrive + play + leave + 0.2 ? 1 : 0;
      if (away && scene.away === away) return;
      scene.away = away;
      const arriving = arrive ? clamp(t / arrive) : 1;
      const playing = clamp(
        ((smoothY - scene.top) / screenHeight - arrive) / play,
      );
      const leaving = leave ? clamp((t - arrive - play) / leave) : 0;
      progress[name] = playing;
      if (arrive) stage.classList.toggle("off", arriving <= 0);
      if (inner && name !== "reg") {
        inner.style.scale = leaving ? String(1 - 0.06 * leaving) : "";
      }
      PLAY[name](arriving, playing, stage);
    });
    if (smoothY !== y) queue();
  };
  const queue = () => {
    queued ||= requestAnimationFrame(draw);
  };

  /** Clears everything scrolling has set, for the plain, still page. */
  const settle = () => {
    [...people, bubble].forEach((el) => el.style.removeProperty("--up"));
    $$("[style*=translate],.stage,.tile,.it,.climb").forEach((el) => {
      el.style.translate = el.style.rotate = "";
      el.style.transform = el.style.clipPath = "";
      if (!el.matches(".nib")) el.style.opacity = "";
    });
    $$(".off").forEach((el) => el.classList.remove("off"));
    nib.style.opacity = "0";
    nightTitle.style.cssText = "";
    scribble.style.strokeDashoffset = "0";
    night.style.opacity = "1";
  };
  const start = () => {
    if (signal.aborted) return;
    root.classList.toggle("mo", motion.matches);
    turnPencilTip();
    removeEventListener("scroll", queue);
    if (!motion.matches) return settle();
    scenes.forEach((scene) => {
      scene.away = null;
    });
    measure();
    smoothY = scrollY;
    addEventListener("scroll", queue, { passive: true, signal });
    queue();
  };
  start();
  motion.addEventListener("change", start, { signal });
  addEventListener("load", start, { signal });
  document.fonts?.ready.then(start);
  let resizing: ReturnType<typeof setTimeout> | undefined;
  let width = innerWidth;
  addEventListener(
    "resize",
    () => {
      // A phone's toolbar sliding away changes only the height.
      if (innerWidth === width && portrait.matches) return queue();
      width = innerWidth;
      clearTimeout(resizing);
      resizing = setTimeout(start, 120);
    },
    { signal },
  );

  // Keyboard: bring a scene on stage when focus lands in it.
  root.addEventListener(
    "focusin",
    (e) => {
      const target = e.target as Element;
      const scene = scenes.find((s) => s.stage.contains(target));
      if (!scene || !root.classList.contains("mo")) return;
      if (!target.matches(":focus-visible")) return;
      const t = (scrollY - scene.top) / screenHeight;
      if (t < scene.arrive || t > scene.arrive + scene.play) {
        scrollTo(0, scene.top + (scene.arrive + 0.02) * screenHeight);
      }
    },
    { signal },
  );

  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("seen");
        seen.unobserve(entry.target);
      }),
    { threshold: 0.6 },
  );
  $$(".ans dl div").forEach((el) => seen.observe(el));

  return () => {
    life.abort();
    cancelAnimationFrame(queued);
    clearTimeout(resizing);
    seen.disconnect();
    ruler.remove();
  };
}
