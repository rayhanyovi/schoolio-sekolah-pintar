"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HelpMenu } from "@/components/help/HelpMenu";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES } from "@/components/landing/art";
import { EntrySide, type Scene } from "@/components/landing/EntrySide";
import { Field, TextArea } from "@/components/landing/fields";
import { landingFonts } from "@/components/landing/fonts";
import { RoleTiles, type TileRole } from "@/components/landing/RoleTiles";
import { useToast } from "@/hooks/use-toast";
import { ROLES } from "@/lib/constants";
import {
  createAcademicYear,
  listAcademicYears,
} from "@/lib/handlers/academic-years";
import {
  completeOnboarding,
  getAuthSession,
  getOnboardingStatus,
  selectOnboardingRole,
} from "@/lib/handlers/auth";
import { createClass, listClasses } from "@/lib/handlers/classes";
import { createMajor, listMajors } from "@/lib/handlers/majors";
import { getSchoolProfile, updateSchoolProfile } from "@/lib/handlers/settings";
import { createSubject, listSubjects } from "@/lib/handlers/subjects";
import { getUserProfile, updateUserProfile } from "@/lib/handlers/users";
import type { AuthSessionSummary, OnboardingStatus } from "@/lib/schemas";

type SchoolForm = {
  schoolCode: string;
  name: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  principalName: string;
};

type ProfileForm = {
  fullName: string;
  birthDate: string;
  avatarUrl: string;
  phone: string;
  address: string;
  bio: string;
};

type SubjectMajorScope =
  | "ALL"
  | "SCIENCE"
  | "SOCIAL"
  | "LANGUAGE"
  | "SCIENCE_SOCIAL"
  | "SOCIAL_LANGUAGE"
  | "SCIENCE_LANGUAGE";

type SubjectTemplate = {
  key: string;
  code: string;
  name: string;
  category: "SCIENCE" | "SOCIAL" | "LANGUAGE" | "ART" | "SPORTS" | "OTHER";
  hoursPerWeek: number;
  majorScope: SubjectMajorScope;
};

type MajorDraft = {
  code: string;
  name: string;
  description: string;
};

type ClassDraft = {
  name: string;
  grade: string;
  section: string;
  majorCode: string;
};

const DEFAULT_SUBJECT_TEMPLATES: SubjectTemplate[] = [
  {
    key: "math",
    code: "MAT",
    name: "Matematika",
    category: "SCIENCE",
    hoursPerWeek: 4,
    majorScope: "ALL",
  },
  {
    key: "indo",
    code: "BIN",
    name: "Bahasa Indonesia",
    category: "LANGUAGE",
    hoursPerWeek: 3,
    majorScope: "ALL",
  },
  {
    key: "english",
    code: "BIG",
    name: "Bahasa Inggris",
    category: "LANGUAGE",
    hoursPerWeek: 3,
    majorScope: "ALL",
  },
  {
    key: "german",
    code: "BJD",
    name: "Bahasa Jerman",
    category: "LANGUAGE",
    hoursPerWeek: 2,
    majorScope: "LANGUAGE",
  },
  {
    key: "science",
    code: "IPA",
    name: "Ilmu Pengetahuan Alam",
    category: "SCIENCE",
    hoursPerWeek: 3,
    majorScope: "SCIENCE_SOCIAL",
  },
  {
    key: "social",
    code: "IPS",
    name: "Ilmu Pengetahuan Sosial",
    category: "SOCIAL",
    hoursPerWeek: 3,
    majorScope: "SOCIAL_LANGUAGE",
  },
  {
    key: "pkn",
    code: "PKN",
    name: "Pendidikan Kewarganegaraan",
    category: "SOCIAL",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "religion",
    code: "AGM",
    name: "Pendidikan Agama",
    category: "OTHER",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "informatics",
    code: "INF",
    name: "Informatika",
    category: "SCIENCE",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "arts",
    code: "SBD",
    name: "Seni Budaya",
    category: "ART",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "sports",
    code: "PJK",
    name: "Pendidikan Jasmani",
    category: "SPORTS",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "craft",
    code: "PRK",
    name: "Prakarya",
    category: "OTHER",
    hoursPerWeek: 2,
    majorScope: "ALL",
  },
  {
    key: "local-language",
    code: "BDA",
    name: "Bahasa Daerah",
    category: "LANGUAGE",
    hoursPerWeek: 2,
    majorScope: "LANGUAGE",
  },
  {
    key: "history",
    code: "SEJ",
    name: "Sejarah",
    category: "SOCIAL",
    hoursPerWeek: 2,
    majorScope: "SOCIAL",
  },
  {
    key: "geography",
    code: "GEO",
    name: "Geografi",
    category: "SOCIAL",
    hoursPerWeek: 2,
    majorScope: "SOCIAL",
  },
  {
    key: "economics",
    code: "EKO",
    name: "Ekonomi",
    category: "SOCIAL",
    hoursPerWeek: 2,
    majorScope: "SOCIAL",
  },
  {
    key: "physics",
    code: "FIS",
    name: "Fisika",
    category: "SCIENCE",
    hoursPerWeek: 3,
    majorScope: "SCIENCE",
  },
  {
    key: "chemistry",
    code: "KIM",
    name: "Kimia",
    category: "SCIENCE",
    hoursPerWeek: 3,
    majorScope: "SCIENCE",
  },
  {
    key: "biology",
    code: "BIO",
    name: "Biologi",
    category: "SCIENCE",
    hoursPerWeek: 3,
    majorScope: "SCIENCE",
  },
];

const toDateInput = (value: Date) => value.toISOString().slice(0, 10);
/** Today, or some days from now, by the visitor's own clock. */
const dayFromNow = (days: number) => {
  const day = new Date();
  day.setDate(day.getDate() + days);
  day.setMinutes(day.getMinutes() - day.getTimezoneOffset());
  return toDateInput(day);
};
const emptyToNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};

const emptyMajorDraft = (): MajorDraft => ({
  code: "",
  name: "",
  description: "",
});

const emptyClassDraft = (): ClassDraft => ({
  name: "",
  grade: "",
  section: "",
  majorCode: "",
});

const normalizeMajorCode = (value: string) => value.trim().toUpperCase();

const majorBucketFromCode = (
  code: string,
): "SCIENCE" | "SOCIAL" | "LANGUAGE" | null => {
  const normalized = normalizeMajorCode(code);
  const scienceHints = ["SCI", "IPA", "MIPA", "SAIN", "STEM"];
  const socialHints = ["SOC", "IPS", "SOS", "HUM"];
  const languageHints = ["LANG", "LNG", "BHS", "BAHASA"];
  if (scienceHints.some((hint) => normalized.includes(hint))) return "SCIENCE";
  if (socialHints.some((hint) => normalized.includes(hint))) return "SOCIAL";
  if (languageHints.some((hint) => normalized.includes(hint)))
    return "LANGUAGE";
  return null;
};

const resolveTemplateMajorIds = (
  scope: SubjectMajorScope,
  majors: Array<{ id: string; code: string }>,
) => {
  if (scope === "ALL") return [];
  const allowedBuckets = scope.split("_");
  const matched = majors.filter((major) => {
    const bucket = majorBucketFromCode(major.code);
    return bucket ? allowedBuckets.includes(bucket) : false;
  });
  if (!matched.length) return [];
  return matched.map((major) => major.id);
};

/* ---- the admin's six steps ---- */

type AdminStep = 0 | 1 | 2 | 3 | 4 | 5;

const ADMIN_STEP_IDS = [
  "profile-basic",
  "school-profile",
  "academic-year",
  "subject-template",
  "major-setup",
  "class-setup",
];

const isStepDone = (status: OnboardingStatus, id: string) =>
  status.steps.some((step) => step.id === id && step.completed);

/** The first step that is not done yet, or the last one. */
const resolveAdminStep = (status: OnboardingStatus) => {
  const next = ADMIN_STEP_IDS.findIndex((id) => !isStepDone(status, id));
  return (next === -1 ? 5 : next) as AdminStep;
};

const FIRST_OPTIONAL_STEP = 4;

/* ---- words and people ---- */

const ROLE_TILES: {
  role: TileRole;
  label: string;
  text: string;
  invited?: string;
}[] = [
  {
    role: ROLES.ADMIN,
    label: "Admin",
    text: "Buat sekolah baru dan isi datanya.",
  },
  {
    role: ROLES.TEACHER,
    label: "Guru",
    text: "Gabung pakai kode sekolah.",
    invited: "Gabung ke sekolah yang mengundang.",
  },
  {
    role: ROLES.STUDENT,
    label: "Siswa",
    text: "Gabung pakai kode sekolah.",
    invited: "Gabung ke sekolah yang mengundang.",
  },
  {
    role: ROLES.PARENT,
    label: "Orang Tua",
    text: "Hubungkan akun pakai kode siswa.",
  },
];

const CAST = {
  admin: [
    POSES.adminClash,
    POSES.adminSaved,
    POSES.adminReport,
    POSES.adminCalendar,
  ],
  teacher: [POSES.teacherSick, POSES.teacherProud],
  student: [POSES.studentSigh, POSES.studentMarked, POSES.studentCool],
  parent: [POSES.parentDoubt, POSES.parentCall],
};

type Moods = { idle: Scene; error: Scene; done: Scene };

const PEOPLE: Record<TileRole, Moods> = {
  ADMIN: {
    idle: { who: "admin", says: "Halo!" },
    error: { who: "admin", pose: POSES.adminClash, says: "Waduh." },
    done: { who: "admin", pose: POSES.adminSaved, says: "Sip!" },
  },
  TEACHER: {
    idle: { who: "teacher", says: "Halo!" },
    error: { who: "teacher", pose: POSES.teacherSick, says: "Hmm." },
    done: { who: "teacher", pose: POSES.teacherProud, says: "Sip!" },
  },
  STUDENT: {
    idle: { who: "student", says: "Halo!" },
    error: { who: "student", pose: POSES.studentSigh, says: "Yah." },
    done: { who: "student", pose: POSES.studentMarked, says: "Hore!" },
  },
  PARENT: {
    idle: { who: "parent", says: "Halo!" },
    error: { who: "parent", pose: POSES.parentDoubt, says: "Lho?" },
    done: { who: "parent", pose: POSES.parentCall, says: "Sip!" },
  },
};

type Page = { title: string; lead: string; scene?: Scene };

const ADMIN_PAGES: (Page & { host: TileRole })[] = [
  {
    title: "Kenalan dulu.",
    lead: "Nama dan tanggal lahir wajib diisi.",
    host: "ADMIN",
  },
  {
    title: "Ceritakan sekolahnya.",
    lead: "Nama, email, dan alamat wajib diisi.",
    host: "ADMIN",
    scene: {
      who: "admin",
      pose: POSES.adminReport,
      says: "Sekolah mana?",
    },
  },
  {
    title: "Tahun ajaran berapa?",
    lead: "Isi satu dulu, yang sedang berjalan.",
    host: "ADMIN",
    scene: { who: "admin", pose: POSES.adminCalendar, says: "Catat dulu." },
  },
  {
    title: "Pilih mata pelajaran.",
    lead: "Yang umum sudah dipilihkan. Bisa ditambah lagi nanti.",
    host: "TEACHER",
    scene: { who: "teacher", says: "Ada apa saja?" },
  },
  {
    title: "Ada jurusan?",
    lead: "Kalau tidak ada, lewati saja.",
    host: "STUDENT",
    scene: { who: "student", pose: POSES.studentCool, says: "Aku IPA!" },
  },
  {
    title: "Susun kelasnya.",
    lead: "Beberapa dulu juga boleh. Sisanya bisa ditambah nanti.",
    host: "TEACHER",
    scene: { who: "teacher", pose: POSES.teacherProud, says: "Terakhir!" },
  },
];

const YEAR_EXISTS: Page & { host: TileRole } = {
  ...ADMIN_PAGES[2],
  title: "Tahun ajaran sudah ada.",
  lead: "Tinggal lanjut. Kalau perlu diubah, buka Pengaturan nanti.",
};

const FAILED = "Belum tersimpan. Coba lagi sebentar.";

export default function Onboarding() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const inviteSchoolId = searchParams.get("schoolId")?.trim() ?? "";
  const inviteSchoolCode = searchParams.get("schoolCode")?.trim() ?? "";
  const isInvited = Boolean(inviteSchoolId || inviteSchoolCode);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  const [error, setError] = useState("");
  const [session, setSession] = useState<AuthSessionSummary | null>(null);
  const [status, setStatus] = useState<OnboardingStatus | null>(null);

  const [pickedRole, setPickedRole] = useState<TileRole | null>(null);
  const [schoolCode, setSchoolCode] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [adminStep, setAdminStep] = useState<AdminStep>(0);

  const [profile, setProfile] = useState<ProfileForm>({
    fullName: "",
    birthDate: "",
    avatarUrl: "",
    phone: "",
    address: "",
    bio: "",
  });
  const [school, setSchool] = useState<SchoolForm>({
    schoolCode: "",
    name: "",
    address: "",
    email: "",
    phone: "",
    website: "",
    principalName: "",
  });
  const [year, setYear] = useState({
    year: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
    semester: "ODD",
    startDate: dayFromNow(0),
    endDate: dayFromNow(180),
  });
  const [subjects, setSubjects] = useState<string[]>([
    "math",
    "indo",
    "english",
    "science",
    "social",
    "religion",
  ]);
  const [majorDrafts, setMajorDrafts] = useState([emptyMajorDraft()]);
  const [classDrafts, setClassDrafts] = useState([emptyClassDraft()]);

  const isBusy = isSaving || isLeaving;

  /* ---- loading ---- */

  const loadContext = useCallback(async () => {
    const [nextSession, nextStatus] = await Promise.all([
      getAuthSession(),
      getOnboardingStatus(),
    ]);

    if (nextStatus.onboardingCompleted) {
      router.replace("/dashboard");
      return;
    }

    if (!nextStatus.roleSelectionRequired) {
      const user = await getUserProfile(nextSession.userId);
      setProfile({
        fullName: user.name ?? "",
        birthDate: user.birthDate ? toDateInput(user.birthDate) : "",
        avatarUrl: user.avatarUrl ?? "",
        phone: user.phone ?? "",
        address: user.address ?? "",
        bio: user.bio ?? "",
      });
      if (nextSession.role === ROLES.ADMIN) {
        const saved = await getSchoolProfile();
        setSchool({
          schoolCode: nextStatus.schoolCode ?? saved.schoolCode ?? "",
          name: saved.name ?? "",
          address: saved.address ?? "",
          email: saved.email ?? "",
          phone: saved.phone ?? "",
          website: saved.website ?? "",
          principalName: saved.principalName ?? "",
        });
        setAdminStep(resolveAdminStep(nextStatus));
      }
    }

    setSchoolCode(inviteSchoolCode || nextStatus.schoolCode || "");
    setSession(nextSession);
    setStatus(nextStatus);
  }, [inviteSchoolCode, router]);

  useEffect(() => {
    let active = true;
    loadContext()
      .catch((caught) => {
        if (!active) return;
        toast({
          title: "Pengaturan awal belum bisa dibuka",
          description:
            caught instanceof Error ? caught.message : "Terjadi kesalahan",
          variant: "destructive",
        });
        router.replace("/auth");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadContext, router, toast]);

  /* A new page starts at its top, and screen readers hear its title. */
  const view = `${pickedRole ?? ""} ${status?.roleSelectionRequired} ${adminStep}`;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const lastView = useRef<string | null>(null);
  useEffect(() => {
    if (isLoading) return;
    if (lastView.current !== null && lastView.current !== view) {
      window.scrollTo(0, 0);
      titleRef.current?.focus({ preventScroll: true });
    }
    lastView.current = view;
  }, [isLoading, view]);

  /* ---- saving ---- */

  /** Runs one save. Anything thrown inside is shown above the buttons. */
  const save = async (work: () => Promise<void>) => {
    if (isBusy) return;
    setIsSaving(true);
    setError("");
    try {
      await work();
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message ? caught.message : FAILED,
      );
    } finally {
      setIsSaving(false);
    }
  };

  const goTo = (step: AdminStep) => {
    setError("");
    setAdminStep(step);
  };

  const saveRole = async () => {
    if (!pickedRole) return;
    const joinsSchool =
      pickedRole === ROLES.TEACHER || pickedRole === ROLES.STUDENT;
    const code = schoolCode.trim() || inviteSchoolCode;
    if (joinsSchool && !inviteSchoolId && !code) {
      throw new Error("Kode sekolahnya belum diisi.");
    }
    if (pickedRole === ROLES.PARENT && !studentCode.trim()) {
      throw new Error("Kode siswanya belum diisi.");
    }
    await selectOnboardingRole({
      role: pickedRole,
      schoolId: joinsSchool ? inviteSchoolId || undefined : undefined,
      schoolCode: joinsSchool && !inviteSchoolId ? code : undefined,
      studentCode:
        pickedRole === ROLES.PARENT ? studentCode.trim() : undefined,
    });
    await loadContext();
  };

  const saveProfile = async () => {
    if (!session) return;
    if (!profile.fullName.trim() || !profile.birthDate) {
      throw new Error("Nama lengkap dan tanggal lahir wajib diisi.");
    }
    await updateUserProfile(session.userId, {
      name: profile.fullName.trim(),
      birthDate: profile.birthDate,
      avatarUrl: emptyToNull(profile.avatarUrl),
      phone: profile.phone.trim(),
      address: profile.address.trim(),
      bio: profile.bio.trim(),
    });
  };

  const saveSchool = async () => {
    if (!school.name.trim() || !school.address.trim() || !school.email.trim()) {
      throw new Error("Nama, email, dan alamat sekolah wajib diisi.");
    }
    await updateSchoolProfile({
      schoolCode: school.schoolCode.trim() || undefined,
      name: school.name.trim(),
      address: school.address.trim(),
      email: school.email.trim(),
      phone: school.phone.trim(),
      website: school.website.trim(),
      principalName: school.principalName.trim(),
    });
  };

  const saveYear = async () => {
    const years = await listAcademicYears();
    if (years.length) return;
    await createAcademicYear({ ...year, isActive: true });
  };

  const saveSubjects = async () => {
    const picked = DEFAULT_SUBJECT_TEMPLATES.filter((item) =>
      subjects.includes(item.key),
    );
    if (!picked.length) {
      throw new Error("Pilih minimal satu mata pelajaran.");
    }
    const [existing, majors] = await Promise.all([
      listSubjects(),
      listMajors(),
    ]);
    const existingCodes = new Set(
      existing.map((item) => item.code.trim().toUpperCase()),
    );
    for (const item of picked) {
      if (existingCodes.has(item.code.toUpperCase())) continue;
      const majorIds = resolveTemplateMajorIds(
        item.majorScope,
        majors.map((major) => ({ id: major.id, code: major.code })),
      );
      await createSubject({
        name: item.name,
        code: item.code,
        category: item.category,
        description: "Template onboarding admin",
        color: "bg-primary",
        hoursPerWeek: item.hoursPerWeek,
        appliesToAllMajors: majorIds.length === 0,
        majorIds: majorIds.length ? majorIds : undefined,
      });
    }
  };

  const saveMajors = async () => {
    const rows = majorDrafts.filter(
      (item) => item.code.trim() || item.name.trim() || item.description.trim(),
    );
    if (!rows.length) return;
    if (rows.some((row) => !row.code.trim())) {
      throw new Error("Setiap jurusan perlu kode, misalnya IPA.");
    }
    const existingCodes = new Set(
      (await listMajors()).map((item) => normalizeMajorCode(item.code)),
    );
    for (const row of rows) {
      const code = normalizeMajorCode(row.code);
      if (existingCodes.has(code)) continue;
      await createMajor({
        code,
        name: row.name.trim() || code,
        description: row.description.trim() || null,
      });
      existingCodes.add(code);
    }
  };

  const saveClasses = async () => {
    const rows = classDrafts.filter(
      (item) =>
        item.name.trim() ||
        item.grade.trim() ||
        item.section.trim() ||
        item.majorCode.trim(),
    );
    if (!rows.length) return;
    for (const row of rows) {
      if (!row.name.trim() || !row.grade.trim() || !row.section.trim()) {
        throw new Error("Nama kelas, tingkat, dan rombel wajib diisi.");
      }
      const grade = Number(row.grade);
      if (!Number.isInteger(grade) || grade <= 0) {
        throw new Error("Tingkat diisi angka, misalnya 10.");
      }
    }
    const [majors, classes] = await Promise.all([listMajors(), listClasses()]);
    const majorCodes = new Set(
      majors.map((item) => normalizeMajorCode(item.code)),
    );
    const unknown = rows
      .map((row) => normalizeMajorCode(row.majorCode))
      .find((code) => code && !majorCodes.has(code));
    if (unknown) {
      throw new Error(
        `Jurusan ${unknown} belum ada. Tambahkan di langkah sebelumnya, atau kosongkan.`,
      );
    }
    const keyOf = (name: string, section: string, grade: number) =>
      `${name.trim().toUpperCase()}::${section.trim().toUpperCase()}::${grade}`;
    const existingKeys = new Set(
      classes.map((item) => keyOf(item.name, item.section, item.grade)),
    );
    for (const row of rows) {
      const grade = Number(row.grade);
      const key = keyOf(row.name, row.section, grade);
      if (existingKeys.has(key)) continue;
      await createClass({
        name: row.name.trim(),
        grade,
        section: row.section.trim(),
        major: normalizeMajorCode(row.majorCode) || null,
      });
      existingKeys.add(key);
    }
  };

  const finish = async () => {
    const result = await completeOnboarding();
    startLeaving(() => router.replace(result.redirectTo));
  };

  const ADMIN_SAVES = [
    saveProfile,
    saveSchool,
    saveYear,
    saveSubjects,
    saveMajors,
    saveClasses,
  ];

  const submitAdminStep = (event: FormEvent) => {
    event.preventDefault();
    void save(async () => {
      await ADMIN_SAVES[adminStep]();
      if (adminStep === 5) {
        await finish();
        return;
      }
      setStatus(await getOnboardingStatus());
      setAdminStep((adminStep + 1) as AdminStep);
    });
  };

  const skipAdminStep = () => {
    if (adminStep === 5) void save(finish);
    else goTo((adminStep + 1) as AdminStep);
  };

  /* ---- pages ---- */

  if (isLoading || !status || !session) {
    return (
      <main className={`lp entry waiting ${landingFonts}`}>
        <p role="status">Sebentar...</p>
      </main>
    );
  }

  if (status.roleSelectionRequired && !pickedRole) {
    return (
      <main className={`lp entry pick ${landingFonts}`}>
        <div className="top">
          <Link className="logo" href="/">
            schoolio
          </Link>
          <span>
            <Link className="plain" href="/auth">
              Ke halaman masuk
            </Link>
            <HelpMenu />
          </span>
        </div>
        <div className="intro">
          <h1 ref={titleRef} tabIndex={-1}>
            Daftar sebagai siapa?
          </h1>
          <p className="lead">
            {isInvited
              ? "Undangan sekolahnya sudah masuk. Tinggal pilih peran."
              : "Pilih satu. Kodenya diisi setelah ini."}
          </p>
        </div>
        <RoleTiles
          roles={ROLE_TILES.filter((item) =>
            status.availableRoles.includes(item.role),
          ).map((item) => ({
            role: item.role,
            label: item.label,
            text: (isInvited && item.invited) || item.text,
          }))}
          action="Daftar sebagai"
          onPick={setPickedRole}
        />
      </main>
    );
  }

  const isAdmin = session.role === ROLES.ADMIN;
  const isPicking = status.roleSelectionRequired;
  const hasYear = isStepDone(status, "academic-year");
  const page: Page & { host: TileRole } = isPicking
    ? { ...rolePage(pickedRole!, isInvited), host: pickedRole! }
    : isAdmin
      ? hasYear && adminStep === 2
        ? YEAR_EXISTS
        : ADMIN_PAGES[adminStep]
      : {
          title: "Kenalan dulu.",
          lead: "Ini langkah terakhir. Nama dan tanggal lahir wajib diisi.",
          host: session.role as TileRole,
        };
  const people = PEOPLE[page.host];
  const scene = error
    ? people.error
    : isLeaving
      ? people.done
      : (page.scene ?? people.idle);
  const problem = error && (
    <p className="note bad" role="alert">
      {error}
    </p>
  );

  return (
    <div className={`lp entry split ${landingFonts}`}>
      <EntrySide cast={CAST} scene={scene} first={people.idle.who} />
      <HelpMenu />

      <main className="desk">
        <div className="sheet-in roomy" key={view}>
          {!isPicking && isAdmin && (
            <p className="count">
              Langkah {adminStep + 1} dari {ADMIN_PAGES.length}
              <i
                style={
                  {
                    "--at": (adminStep + 1) / ADMIN_PAGES.length,
                  } as CSSProperties
                }
              />
            </p>
          )}
          <h1 ref={titleRef} tabIndex={-1}>
            {page.title}
          </h1>
          <p className="lead">{page.lead}</p>

          {isPicking ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save(saveRole);
              }}
            >
              {(pickedRole === ROLES.TEACHER || pickedRole === ROLES.STUDENT) &&
                !isInvited && (
                  <Field
                    id="schoolCode"
                    label="Kode sekolah"
                    hint="Minta ke admin sekolah. Kodenya ada di menu Pengaturan."
                    placeholder="SCH-ABC12345"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={schoolCode}
                    onChange={(event) => setSchoolCode(event.target.value)}
                    required
                  />
                )}
              {pickedRole === ROLES.PARENT && (
                <Field
                  id="studentCode"
                  label="Kode siswa"
                  hint="Ada di halaman Profil akun anak, dengan nama ID Siswa."
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={studentCode}
                  onChange={(event) => setStudentCode(event.target.value)}
                  required
                />
              )}
              <p>Setelah ini, peran tidak bisa diganti sendiri.</p>
              {problem}
              <div className="nav">
                <button
                  type="button"
                  className="text"
                  disabled={isBusy}
                  onClick={() => {
                    setError("");
                    setPickedRole(null);
                  }}
                >
                  Ganti peran
                </button>
                <button type="submit" className="btn" disabled={isBusy}>
                  {isBusy
                    ? "Sebentar..."
                    : pickedRole === ROLES.ADMIN
                      ? "Buat sekolah"
                      : pickedRole === ROLES.PARENT
                        ? "Hubungkan"
                        : "Gabung"}
                </button>
              </div>
            </form>
          ) : isAdmin ? (
            <form onSubmit={submitAdminStep}>
              {adminStep === 0 && (
                <ProfileFields value={profile} onChange={setProfile} />
              )}
              {adminStep === 1 && (
                <SchoolFields value={school} onChange={setSchool} />
              )}
              {adminStep === 2 && !hasYear && (
                <YearFields value={year} onChange={setYear} />
              )}
              {adminStep === 3 && (
                <SubjectChips value={subjects} onChange={setSubjects} />
              )}
              {adminStep === 4 && (
                <MajorRows value={majorDrafts} onChange={setMajorDrafts} />
              )}
              {adminStep === 5 && (
                <ClassRows value={classDrafts} onChange={setClassDrafts} />
              )}
              {problem}
              <div className="nav">
                {adminStep > 0 && (
                  <button
                    type="button"
                    className="text"
                    disabled={isBusy}
                    onClick={() => goTo((adminStep - 1) as AdminStep)}
                  >
                    Kembali
                  </button>
                )}
                {adminStep >= FIRST_OPTIONAL_STEP && (
                  <button
                    type="button"
                    className="text"
                    disabled={isBusy}
                    onClick={skipAdminStep}
                  >
                    Lewati dulu
                  </button>
                )}
                <button type="submit" className="btn" disabled={isBusy}>
                  {isBusy
                    ? "Sebentar..."
                    : adminStep === 5
                      ? "Selesai"
                      : "Lanjut"}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save(async () => {
                  await saveProfile();
                  await finish();
                });
              }}
            >
              <ProfileFields value={profile} onChange={setProfile} />
              {problem}
              <div className="nav">
                <button type="submit" className="btn" disabled={isBusy}>
                  {isBusy ? "Sebentar..." : "Selesai"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

const rolePage = (role: TileRole, isInvited: boolean): Page => {
  if (role === ROLES.ADMIN) {
    return {
      title: "Buat sekolah baru.",
      lead: "Admin tidak perlu kode. Sekolahnya dibuat sekarang, datanya diisi setelah ini.",
      scene: { who: "admin", says: "Ayo mulai!" },
    };
  }
  if (role === ROLES.PARENT) {
    return {
      title: "Siapa anaknya?",
      lead: "Tulis kode siswa untuk menghubungkan akun ini dengan akun anak.",
      scene: { who: "parent", says: "Tanya anak dulu." },
    };
  }
  const who = role === ROLES.TEACHER ? "teacher" : "student";
  return isInvited
    ? {
        title: "Undangannya sudah masuk.",
        lead: "Akun ini akan bergabung ke sekolah yang mengirim tautan. Tidak perlu kode.",
        scene: { who, says: "Asyik!" },
      }
    : {
        title: "Sekolahnya di mana?",
        lead: "Tulis kode sekolah untuk bergabung.",
        scene: { who, says: "Kodenya apa?" },
      };
};

/* ---- form parts ---- */

type Part<T> = { value: T; onChange: (next: T) => void };

function ProfileFields({ value, onChange }: Part<ProfileForm>) {
  const [startsOpen] = useState(
    Boolean(value.phone || value.address || value.avatarUrl || value.bio),
  );
  const set = (key: keyof ProfileForm) => (event: { target: { value: string } }) =>
    onChange({ ...value, [key]: event.target.value });
  return (
    <>
      <div className="pair">
        <Field
          id="profileName"
          label="Nama lengkap"
          autoComplete="name"
          value={value.fullName}
          onChange={set("fullName")}
          required
        />
        <Field
          id="profileBirthDate"
          label="Tanggal lahir"
          type="date"
          autoComplete="bday"
          value={value.birthDate}
          onChange={set("birthDate")}
          required
        />
      </div>
      <details className="more" open={startsOpen}>
        <summary>Tambahan, boleh nanti</summary>
        <div>
          <div className="pair">
            <Field
              id="profilePhone"
              label="Telepon"
              type="tel"
              autoComplete="tel"
              value={value.phone}
              onChange={set("phone")}
            />
            <Field
              id="profileAddress"
              label="Alamat"
              autoComplete="street-address"
              value={value.address}
              onChange={set("address")}
            />
          </div>
          <Field
            id="profileAvatar"
            label="Tautan foto profil"
            inputMode="url"
            placeholder="https://"
            value={value.avatarUrl}
            onChange={set("avatarUrl")}
          />
          <TextArea
            id="profileBio"
            label="Tentang diri"
            value={value.bio}
            onChange={set("bio")}
          />
        </div>
      </details>
    </>
  );
}

function SchoolFields({ value, onChange }: Part<SchoolForm>) {
  const [startsOpen] = useState(
    Boolean(value.phone || value.website || value.principalName),
  );
  const set = (key: keyof SchoolForm) => (event: { target: { value: string } }) =>
    onChange({ ...value, [key]: event.target.value });
  return (
    <>
      <div className="pair">
        <Field
          id="schoolName"
          label="Nama sekolah"
          value={value.name}
          onChange={set("name")}
          required
        />
        <Field
          id="schoolEmail"
          label="Email sekolah"
          type="email"
          value={value.email}
          onChange={set("email")}
          required
        />
      </div>
      <TextArea
        id="schoolAddress"
        label="Alamat sekolah"
        value={value.address}
        onChange={set("address")}
        required
      />
      <Field
        id="schoolCode"
        label="Kode sekolah"
        hint="Guru dan siswa memakai kode ini untuk bergabung."
        autoComplete="off"
        spellCheck={false}
        value={value.schoolCode}
        onChange={set("schoolCode")}
      />
      <details className="more" open={startsOpen}>
        <summary>Tambahan, boleh nanti</summary>
        <div>
          <div className="pair">
            <Field
              id="schoolPhone"
              label="Telepon"
              type="tel"
              value={value.phone}
              onChange={set("phone")}
            />
            <Field
              id="schoolWebsite"
              label="Website"
              inputMode="url"
              value={value.website}
              onChange={set("website")}
            />
          </div>
          <Field
            id="schoolPrincipal"
            label="Kepala sekolah"
            value={value.principalName}
            onChange={set("principalName")}
          />
        </div>
      </details>
    </>
  );
}

type YearForm = {
  year: string;
  semester: string;
  startDate: string;
  endDate: string;
};

function YearFields({ value, onChange }: Part<YearForm>) {
  const set = (key: keyof YearForm) => (event: { target: { value: string } }) =>
    onChange({ ...value, [key]: event.target.value });
  return (
    <>
      <Field
        id="academicYear"
        label="Tahun ajaran"
        placeholder="2026/2027"
        value={value.year}
        onChange={set("year")}
        required
      />
      <fieldset>
        <legend>Semester</legend>
        <div className="chips">
          {[
            ["ODD", "Ganjil"],
            ["EVEN", "Genap"],
          ].map(([key, label]) => (
            <label className="chip" key={key}>
              <input
                type="radio"
                name="semester"
                value={key}
                checked={value.semester === key}
                onChange={set("semester")}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="pair">
        <Field
          id="yearStart"
          label="Mulai"
          type="date"
          value={value.startDate}
          onChange={set("startDate")}
          required
        />
        <Field
          id="yearEnd"
          label="Selesai"
          type="date"
          value={value.endDate}
          onChange={set("endDate")}
          required
        />
      </div>
    </>
  );
}

function SubjectChips({ value, onChange }: Part<string[]>) {
  return (
    <fieldset>
      <legend>{value.length} dipilih</legend>
      <div className="chips">
        {DEFAULT_SUBJECT_TEMPLATES.map((item) => (
          <label className="chip" key={item.key}>
            <input
              type="checkbox"
              checked={value.includes(item.key)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, item.key]
                    : value.filter((key) => key !== item.key),
                )
              }
            />
            {item.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Changing, adding and removing rows, shared by majors and classes. */
const rowsOf = <T,>(rows: T[], onChange: (next: T[]) => void) => ({
  set: (index: number, next: Partial<T>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...next } : row))),
  remove: (index: number) => onChange(rows.filter((_, i) => i !== index)),
});

function MajorRows({ value, onChange }: Part<MajorDraft[]>) {
  const rows = rowsOf(value, onChange);
  return (
    <>
      {value.map((row, index) => (
        <fieldset className="item" key={index}>
          <legend className="vh">Jurusan {index + 1}</legend>
          <div className="pair tight">
            <Field
              id={`majorCode${index}`}
              label="Kode"
              placeholder="IPA"
              value={row.code}
              onChange={(event) =>
                rows.set(index, { code: event.target.value.toUpperCase() })
              }
            />
            <Field
              id={`majorName${index}`}
              label="Nama"
              value={row.name}
              onChange={(event) => rows.set(index, { name: event.target.value })}
            />
          </div>
          <Field
            id={`majorDescription${index}`}
            label="Keterangan, boleh kosong"
            value={row.description}
            onChange={(event) =>
              rows.set(index, { description: event.target.value })
            }
          />
          {value.length > 1 && (
            <button
              type="button"
              className="text"
              onClick={() => rows.remove(index)}
            >
              Hapus<span className="vh"> jurusan {index + 1}</span>
            </button>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        className="chip add"
        onClick={() => onChange([...value, emptyMajorDraft()])}
      >
        Tambah jurusan
      </button>
    </>
  );
}

function ClassRows({ value, onChange }: Part<ClassDraft[]>) {
  const rows = rowsOf(value, onChange);
  return (
    <>
      {value.map((row, index) => (
        <fieldset className="item" key={index}>
          <legend className="vh">Kelas {index + 1}</legend>
          <div className="pair tight">
            <Field
              id={`className${index}`}
              label="Nama kelas"
              placeholder="X IPA 1"
              value={row.name}
              onChange={(event) => rows.set(index, { name: event.target.value })}
            />
            <Field
              id={`classGrade${index}`}
              label="Tingkat"
              placeholder="10"
              inputMode="numeric"
              value={row.grade}
              onChange={(event) =>
                rows.set(index, { grade: event.target.value })
              }
            />
            <Field
              id={`classSection${index}`}
              label="Rombel"
              placeholder="A"
              value={row.section}
              onChange={(event) =>
                rows.set(index, { section: event.target.value })
              }
            />
            <Field
              id={`classMajor${index}`}
              label="Kode jurusan"
              placeholder="Opsional"
              value={row.majorCode}
              onChange={(event) =>
                rows.set(index, { majorCode: event.target.value.toUpperCase() })
              }
            />
          </div>
          {value.length > 1 && (
            <button
              type="button"
              className="text"
              onClick={() => rows.remove(index)}
            >
              Hapus<span className="vh"> kelas {index + 1}</span>
            </button>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        className="chip add"
        onClick={() => onChange([...value, emptyClassDraft()])}
      >
        Tambah kelas
      </button>
    </>
  );
}
