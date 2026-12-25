import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import "./base.css";
import "./landing.css";
import {
  heroArt,
  POSES,
  raisedPaperArt,
  schoolArt,
  type Person,
  type Pose,
} from "./art";
import { Cast } from "./Cast";
import {
  CLASS_LIST,
  DAYS,
  FAQ,
  NOTEBOOK_TABS,
  QUESTIONS,
  TIMETABLE,
} from "./content";
import { landingFonts } from "./fonts";
import { LandingMotion } from "./LandingMotion";

/*
 * The landing page. This file is the still page; scenes.ts plays the demos as
 * the visitor scrolls and handles clicks. The artwork is already compressed,
 * so images are served as they are (`unoptimized`).
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const vars = (style: Vars) => style;

// Runs before first paint, so scenes don't change height after loading.
const MOTION_SCRIPT = `document.currentScript.parentElement.classList.toggle("mo",matchMedia("(prefers-reduced-motion:no-preference) and (min-height:520px)").matches)`;

/** Holds the screen while its demo plays. Lengths are in screen heights. */
function Scene({
  name,
  id = name,
  arrive = 0,
  play,
  leave = 0,
  night = false,
  children,
}: {
  name: string;
  id?: string;
  arrive?: number;
  play: number;
  leave?: number;
  night?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`sc ${name}${arrive ? " over" : ""}${night ? " night" : ""}`}
      data-s={name}
      style={vars({ "--a": arrive, "--b": play, "--c": leave })}
    >
      <i className="an" id={id} style={{ top: `${arrive * 100 + 2}lvh` }} />
      <div className="stage">{children}</div>
    </section>
  );
}

function Cursor({ name, id }: { name: string; id: string }) {
  return (
    <div className="cur" id={id} aria-hidden="true">
      <svg viewBox="0 0 26 28">
        <path
          d="M3 2l20 11-9 3-4 9z"
          fill="var(--ink)"
          stroke="#fff"
          strokeWidth="3"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </svg>
      <b>{name}</b>
    </div>
  );
}

const PEOPLE: readonly {
  who: Person;
  name: string;
  color: string;
  height: string;
  zoom: number;
  poses: readonly Pose[];
}[] = [
  {
    who: "admin",
    name: "Pak Hadi, admin",
    color: "--pink",
    height: "68cqh",
    zoom: 1.12,
    poses: [POSES.adminCalendar, POSES.adminReport],
  },
  {
    who: "parent",
    name: "Raka’s mum",
    color: "--sky",
    height: "68cqh",
    zoom: 1.12,
    poses: [POSES.parentDoubt, POSES.parentCall],
  },
  {
    who: "student",
    name: "Raka, student",
    color: "--sky",
    height: "69cqh",
    zoom: 1.18,
    poses: [POSES.studentSigh, POSES.studentCool],
  },
  {
    who: "teacher",
    name: "Bu Rina, teacher",
    color: "--pink",
    height: "70cqh",
    zoom: 1.28,
    poses: [POSES.teacherProud, POSES.teacherMoved],
  },
];

function AskAnyone() {
  const [first] = QUESTIONS;
  return (
    <Scene name="ask" play={2.1}>
      <button type="button" className="q">
        <span id="q">{first.ask}</span>
        <small>Tap to ask something else</small>
      </button>
      <h2>
        Ask anyone.
        <br /> Same answer.
      </h2>
      <p className="lead">
        The office, the teacher, the student and the parent all open the same
        record. So the answer doesn’t depend on who you ask, or on who
        remembered to pass it on.
      </p>
      <div className="four">
        {PEOPLE.map((person, i) => (
          <div
            key={person.who}
            className="who"
            style={vars({
              "--b": `var(${person.color})`,
              "--h": person.height,
              "--z": person.zoom,
            })}
          >
            <Cast who={person.who} poses={person.poses} />
            <div className="say" style={vars({ "--i": i })}>
              <b>{first.answer}</b>
              <span>{first.says[i]}</span>
            </div>
            <small>{person.name}</small>
          </div>
        ))}
      </div>
    </Scene>
  );
}

function Timetable() {
  return (
    <Scene name="office" play={1.7} leave={0.8}>
      <div className="ptab" />
      <div className="in">
        <h2>Nobody teaches in two rooms at once.</h2>
        <p className="lead">
          If the teacher, the class or the room is taken, Schoolio won’t save
          the lesson.
        </p>
        <div className="sheet">
          <span className="tabb">Class X IPA 1</span>
          <div className="tray">
            <button
              type="button"
              className="tile"
              id="tile"
              aria-describedby="msg"
            >
              <b>Chemistry</b>Bu Rina, Lab 1
            </button>
            <p id="msg" aria-live="polite" />
          </div>
          <div className="tt" id="tt">
            <i />
            {DAYS.map((day) => (
              <span key={day} className="h">
                {day}
              </span>
            ))}
            {TIMETABLE.map(({ time, slots }) => [
              <span key={time} className="tm">
                {time}
              </span>,
              ...slots.map((slot, i) =>
                "clash" in slot ? (
                  <button
                    key={`${time}-${i}`}
                    type="button"
                    className="sl"
                    data-w={slot.clash}
                    aria-label={`${DAYS[i]} ${time}, empty`}
                  />
                ) : (
                  <span
                    key={`${time}-${i}`}
                    className="sl"
                    data-s={slot.short}
                    style={vars({ "--b": `var(${slot.color})` })}
                  >
                    {slot.name}
                  </span>
                ),
              ),
            ])}
          </div>
          <Cursor name="Pak Hadi" id="c1" />
        </div>
        <Cast
          who="admin"
          alt="Pak Hadi, the school admin, holding a yellow folder"
          className="man"
          poses={[POSES.adminClash, POSES.adminSaved]}
        />
      </div>
    </Scene>
  );
}

function Register() {
  return (
    <Scene name="reg" id="register" arrive={0.8} play={1.4} leave={0.8}>
      <div className="in">
        <div className="half hr">
          <h2>Raka’s mum sees it.</h2>
          <div className="phone">
            <div className="scr" id="scr" aria-live="polite" />
          </div>
          <Cast
            who="parent"
            alt="Raka’s mum looking at her phone"
            className="p"
            poses={[POSES.parentSick, POSES.parentAbsent]}
          />
        </div>
        <div className="half hl">
          <h2>Bu Rina taps once.</h2>
          <Cast
            who="teacher"
            alt="Bu Rina, a teacher, ticking a list on her clipboard"
            className="t"
            poses={[POSES.teacherSick, POSES.teacherAbsent]}
          />
          <div className="clip">
            <svg viewBox="0 0 150 74" aria-hidden="true">
              <path
                fill="#eaa53c"
                d="M8 74V48q0-14 14-14h24q4 0 5-6C54 10 62 2 75 2s21 8 24 26q1 6 5 6h24q14 0 14 14v26z"
              />
              <path fill="#d08c28" d="M8 58h134v16H8z" />
              <circle cx="75" cy="24" r="9" fill="#f9bd5b" />
            </svg>
            <ul id="reg">
              {CLASS_LIST.map((name) => (
                <li key={name} className={name === "Raka" ? "me" : undefined}>
                  <span>{name}</span>
                  <button type="button" className="st" data-n={name} />
                </li>
              ))}
            </ul>
            <p className="foot" id="cnt" aria-live="polite" />
            <Cursor name="Bu Rina" id="c2" />
          </div>
        </div>
      </div>
    </Scene>
  );
}

function Homework() {
  return (
    <Scene name="home" id="homework" arrive={0.8} play={1.5} leave={0.9}>
      <div className="rings" aria-hidden="true" />
      <div className="in">
        <Cast
          who="student"
          alt="Raka, a student, with a backpack, a pencil and a notebook"
          className="boy"
          poses={[POSES.studentHandin, POSES.studentMarked]}
        />
        <div className="txt">
          <h2>
            “What homework?”
            <br />
            no longer works.
          </h2>
          <p className="lead">
            Every task sits in one list, with the day it’s due and what the
            teacher said.
          </p>
        </div>
        <div className="book">
          <div className="pgs" id="pg" role="tabpanel" />
          <div
            className="tabs"
            role="tablist"
            aria-label="Raka’s notebook"
            id="tabs"
          >
            {NOTEBOOK_TABS.map((tab, i) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-controls="pg"
                aria-selected={i === 0}
                style={vars({ "--b": `var(${tab.color})` })}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <Cursor name="Raka" id="c3" />
        </div>
      </div>
    </Scene>
  );
}

function Grades() {
  return (
    <Scene name="grade" id="grades" arrive={0.9} play={1.2} leave={1}>
      <div className="in">
        <div className="gt">
          <div>
            <h2>Every mark pulls its weight.</h2>
            <p className="lead">
              Teachers decide how much each part counts. Schoolio does the sum
              for the whole class, and the report card follows.
            </p>
          </div>
          <output id="sum" aria-live="off">
            83.8
          </output>
        </div>
        <div className="long">
          <div className="rub" />
          <div className="fer" />
          <div className="body" id="body" />
          <svg
            className="tip"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g id="tipg">
              <path fill="#fdeeda" d="M0 0L94 44q6 6 0 12L0 100z" />
              <path fill="#eccfb0" d="M0 66L98 50q0 4-4 6L0 100z" />
              <path fill="#35191d" d="M66 31L94 44q6 6 0 12L66 69q-7-18 0-38z" />
            </g>
          </svg>
        </div>
      </div>
    </Scene>
  );
}

const SCRIBBLE = `M-12 2${Array.from(
  { length: 8 },
  (_, i) => `L${i % 2 ? -12 : 112} ${2 + (i + 1) * 13}`,
).join("")}`;

function BetweenTheBells() {
  return (
    <Scene name="rest" id="between" arrive={1} play={0.9} night>
      <div className="bgf" />
      <svg
        className="scrib"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path id="zig" pathLength="1" d={SCRIBBLE} />
      </svg>
      <svg className="nib" viewBox="0 0 200 60" aria-hidden="true">
        <path
          fill="#e8626d"
          d="M172 6h14q12 0 12 12v24q0 12-12 12h-14z"
        />
        <path fill="#fff" d="M156 6h16v48h-16z" />
        <path fill="#d9c4bb" d="M162 6h5v48h-5z" />
        <path fill="#f9bd5b" d="M48 6h108v48H48z" />
        <path fill="#dba04c" d="M48 37h108v17H48z" />
        <path fill="#fdeeda" d="M48 6L3 27q-4 3 0 6l45 21z" />
        <path fill="#244d3d" d="M18 20L3 27q-4 3 0 6l15 7q5-10 0-20z" />
      </svg>
      <div className="rc">
        <h2>And everything between the bells.</h2>
        <div className="its">
          <div className="it">
            <div className="obj">
              <div className="obj chat">Do we show the working for number 4?</div>
              <div className="obj chat">Yes. It’s worth half.</div>
            </div>
            <p>
              <b>Ask once, for everyone.</b>
              <span>
                Class discussions a teacher can pin, and lock once they’re
                settled.
              </span>
            </p>
          </div>
          <div className="it">
            <div className="obj cards">
              Why does sea water boil above 100 °C?
              <small>Chemistry, medium</small>
            </div>
            <p>
              <b>Write a good question once.</b>
              <span>
                Keep it in the question bank and pull it into the next quiz.
              </span>
            </p>
          </div>
          <div className="it">
            <div className="obj cal">
              <em>October</em>
              <b>23</b>Friday, art fair
            </div>
            <p>
              <b>See the week coming.</b>
              <span>Deadlines, activities and holidays on one calendar.</span>
            </p>
          </div>
          <div className="it">
            <div className="obj file">
              Acids and bases<small>Unit 4, 12 pages</small>
            </div>
            <p>
              <b>Missed a lesson? Read it.</b>
              <span>
                Teachers leave the material where the class can find it.
              </span>
            </p>
          </div>
        </div>
      </div>
    </Scene>
  );
}

function Answers() {
  return (
    <section className="ans" id="answers">
      <svg className="tail" viewBox="0 0 160 130" aria-hidden="true">
        <path d="M0 0H160C120 40 96 84 104 130C48 110 8 60 0 0Z" />
      </svg>
      <h2>Now ask us.</h2>
      <dl>
        {FAQ.map(({ q, short, long }) => (
          <div key={q}>
            <dt>{q}</dt>
            <dd className={short === "Yes." ? "d y" : "d"}>{short}</dd>
            <dd className="x">{long}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STEPS = [
  {
    title: "Lay out the school",
    text: "Academic year, majors, subjects and classes, in the terms you already use.",
    color: "--sun",
    height: "37%",
    width: "100%",
  },
  {
    title: "Build the timetable",
    text: "Every clash is caught before it reaches a classroom.",
    color: "--coral",
    height: "53%",
    width: "84%",
  },
  {
    title: "Hand out the codes",
    text: "Each family gets one, linked to their own child.",
    color: "--mint",
    height: "69%",
    width: "68%",
  },
];

function Setup() {
  return (
    <Scene name="setup" play={1.1}>
      <div className="in">
        <h2>
          Three steps
          <br />
          and you’re in.
        </h2>
        <Image src={raisedPaperArt} alt="" className="climb" unoptimized />
        <ol className="stairs">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              style={vars({
                "--b": `var(${step.color})`,
                "--hh": step.height,
                "--ww": step.width,
              })}
            >
              <span className="d" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </Scene>
  );
}

/**
 * With demo mode on, /auth redirects to /demo, so the page only offers the
 * demo. With it off, /demo doesn't exist, so the page only offers /auth.
 */
export function Landing({ isDemo }: { isDemo: boolean }) {
  return (
    <div
      id="top"
      className={`lp ${landingFonts}`}
      lang="en"
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} />
      <a className="skip" href="#ask">
        Skip to content
      </a>
      <header>
        <div className="stage hero" style={{ background: "var(--sky)" }}>
          <nav className="nav" aria-label="Main">
            <a className="logo" href="#top">
              schoolio
            </a>
            <a href="#office">Timetables</a>
            <a href="#register">Attendance</a>
            <a href="#grades">Grades</a>
            <a href="#answers">Questions</a>
            {isDemo ? (
              <a className="cta" href="#start">
                Try the demo
              </a>
            ) : (
              <Link className="cta" href="/auth">
                Sign in
              </Link>
            )}
          </nav>
          <div className="hg">
            <div>
              <h1>Get the whole school on the same page.</h1>
              <p className="lead">
                Schoolio keeps attendance, timetables, homework, grades and
                report cards in one place, for Indonesian SMP, SMA and SMK.
              </p>
              <div className="go">
                {isDemo ? (
                  <a className="btn" href="#start">
                    Try the demo
                  </a>
                ) : (
                  <Link className="btn" href="/auth">
                    Open Schoolio
                  </Link>
                )}
                <a className="plain" href="#ask">
                  See how it works
                </a>
              </div>
            </div>
            <Image
              src={heroArt}
              alt="A teacher and two students laughing over an open book"
              preload
              unoptimized
            />
          </div>
        </div>
      </header>
      <main>
        <AskAnyone />
        <Timetable />
        <Register />
        <Homework />
        <Grades />
        <BetweenTheBells />
        <Answers />
        <Setup />
        <section className="end" id="start">
          <h2>Come in, look around.</h2>
          <p className="lead">
            {isDemo
              ? "The demo opens a sample school that’s yours to click through."
              : "Sign in to your school, or register and set one up."}
          </p>
          <div className="go">
            <Link className="btn" href={isDemo ? "/demo" : "/auth"}>
              {isDemo ? "Open the demo" : "Open Schoolio"}
            </Link>
          </div>
          <Image
            src={schoolArt}
            alt="Four students sitting in front of their school"
            unoptimized
          />
        </section>
      </main>
      <footer>
        <a className="logo" href="#top">
          schoolio
        </a>
        <a href="#office">Timetables</a>
        <a href="#register">Attendance</a>
        <a href="#homework">Homework</a>
        <a href="#grades">Grades</a>
        <a href="#answers">Questions</a>
        <p>Built for Indonesian schools, and still growing.</p>
      </footer>
      <LandingMotion />
    </div>
  );
}
