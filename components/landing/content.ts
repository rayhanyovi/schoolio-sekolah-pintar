// Copy shared by the server markup (Landing.tsx) and the demos (scenes.ts).

export type Question = {
  ask: string;
  answer: string;
  /** How each person says it, in the order of PEOPLE. */
  says: readonly [string, string, string, string];
};

export const QUESTIONS: readonly Question[] = [
  {
    ask: "Was Raka in class today?",
    answer: "Yes.",
    says: [
      "It’s in the register.",
      "I checked on my phone.",
      "Front row. Ask Bu Rina.",
      "Here by 07.04.",
    ],
  },
  {
    ask: "When’s the essay due?",
    answer: "Friday.",
    says: [
      "It’s on the calendar.",
      "He said “no homework”.",
      "Sadly, yes.",
      "I set it myself.",
    ],
  },
  {
    ask: "What did he get?",
    answer: "87.",
    says: [
      "It’s in his report card.",
      "Grandma knows already.",
      "No big deal.",
      "A very good ending.",
    ],
  },
];

/** Marks a teacher can give, and what the parent's phone then shows. */
export const MARKS = [
  {
    label: "Here",
    color: "--mint",
    icon: "M4 12l5 5L18 6",
    phone: "In class.",
    note: "Bu Rina marked him here at 07.04.",
    pose: 0,
  },
  {
    label: "Sick",
    color: "--sun",
    icon: "M11 4v14M4 11h14",
    phone: "Sick today.",
    note: "Bu Rina marked him sick at 07.04.",
    pose: 1,
  },
  {
    label: "Excused",
    color: "--pink",
    icon: "M4 11h14",
    phone: "Excused.",
    note: "Bu Rina has his permission note.",
    pose: 0,
  },
  {
    label: "Absent",
    color: "--coral",
    icon: "M5 5l12 12M17 5L5 17",
    phone: "Not in class.",
    note: "Bu Rina marked him absent at 07.04.",
    pose: 2,
  },
] as const;

export const CLASS_LIST = ["Aditya", "Dimas", "Nara", "Raka", "Salsabila"];

export const NOTEBOOK_TABS = [
  { label: "To do", color: "--paper" },
  { label: "Handed in", color: "--sky" },
  { label: "Marked", color: "--pink" },
] as const;

export const GRADE_PARTS = [
  { label: "Homework", score: 88, color: "--sun" },
  { label: "Quizzes", score: 82, color: "--mint" },
  { label: "Exams", score: 79, color: "--sky" },
  { label: "Practicals", score: 91, color: "--pink" },
] as const;

export const FAQ = [
  {
    q: "Can parents read their child’s answers?",
    short: "No.",
    long: "They see attendance, what was handed in, and grades. The answers stay between the student and the teacher.",
  },
  {
    q: "Is the app in Indonesian?",
    short: "Yes.",
    long: "Tahun Ajaran, Wali Kelas, Jurusan and Rapor mean what your school already means by them.",
  },
  {
    q: "Can we run it on our own server?",
    short: "Yes.",
    long: "Or in the cloud. Either way, each school’s data is kept apart.",
  },
  {
    q: "Can students message each other privately?",
    short: "No.",
    long: "There’s no private chat. Class discussions happen in a forum that teachers can pin and lock.",
  },
  {
    q: "Does it export to e-Rapor or Dapodik?",
    short: "Not yet.",
    long: "If your school depends on that today, you should know before you try it.",
  },
  {
    q: "Can it email a parent about an absence?",
    short: "Yes.",
    long: "Once your school has set up its own email in Schoolio.",
  },
] as const;

type Lesson = { name: string; short: string; color: string };
/** An empty slot; `clash` says why Chemistry can't go there. */
type Slot = { clash: string };

const lesson = (name: string, short: string, color: string): Lesson => ({
  name,
  short,
  color,
});
const maths = lesson("Maths", "Math", "--sky");
const english = lesson("English", "Engl", "--mint");
const physics = lesson("Physics", "Phys", "--mint");
const history = lesson("History", "Hist", "--sun");
const free: Slot = { clash: "" };

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;

export const TIMETABLE: readonly {
  time: string;
  slots: readonly (Lesson | Slot)[];
}[] = [
  {
    time: "07.00",
    slots: [
      maths,
      { clash: "Bu Rina is teaching X IPA 3 then." },
      english,
      lesson("Biology", "Biol", "--pink"),
      lesson("Sport", "Sport", "--sun"),
    ],
  },
  {
    time: "08.30",
    slots: [
      physics,
      history,
      { clash: "Lab 1 is taken by XI IPA 2." },
      maths,
      free,
    ],
  },
  {
    time: "10.15",
    slots: [
      free,
      lesson("Indonesian", "Indo", "--pink"),
      physics,
      { clash: "Bu Rina is teaching XI IPA 1 then." },
      lesson("Religion", "Relig", "--sky"),
    ],
  },
  {
    time: "13.00",
    slots: [
      lesson("Art", "Art", "--sky"),
      english,
      free,
      history,
      { clash: "Lab 1 is taken by XII IPA 1." },
    ],
  },
];
