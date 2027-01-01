import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MENU } from "@/components/dash/menu";
import { ROLES, type Role } from "@/lib/constants";
import { helpAt, helpFor, search } from "@/lib/help/find";
import { PAGES } from "@/lib/help/guides";
import { forDevice, recordingKey } from "@/lib/help/recording";
import { makeCamera, makeFilm, stepAt, viewAt, wholeView } from "@/lib/help/timeline";
import type { Device, Guide, Recording } from "@/lib/help/types";

const ALL_ROLES = Object.values(ROLES) as Role[];
const DEVICES: Device[] = ["desktop", "phone"];
const FOLDER = path.join(process.cwd(), "public/help");

const guides = PAGES.flatMap((page) => page.guides.map((guide) => ({ page, guide })));
const keysOf = ({ page, guide }: (typeof guides)[number]) =>
  guide.perRole
    ? (guide.roles ?? page.roles ?? ALL_ROLES).map((role) => recordingKey(guide, role))
    : [recordingKey(guide)];

const read = (key: string, device: Device) =>
  JSON.parse(fs.readFileSync(path.join(FOLDER, key, device, "tour.json"), "utf8")) as Recording;

/** Every address below app/dashboard, as written in the folders. */
const dashboardRoutes = () => {
  const found: string[] = [];
  const walk = (folder: string, route: string) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(folder, entry.name), `${route}/${entry.name}`);
      else if (entry.name === "page.tsx") found.push(route);
    }
  };
  walk(path.join(process.cwd(), "app/dashboard"), "/dashboard");
  return found;
};

describe("help for every page", () => {
  it.each(ALL_ROLES)("covers everything in the menu of %s", (role) => {
    for (const isSaas of [true, false]) {
      const all = helpFor(PAGES, { role, isSaas });
      for (const { href, label } of MENU[role]) {
        const help = all.find((page) => page.route === href);
        expect(help, `${role} ${href}`).toBeDefined();
        expect(help!.title).toBe(label);
        expect(help!.guides.length, `${role} ${href}`).toBeGreaterThan(0);
        expect(help!.about.length).toBeGreaterThan(20);
      }
    }
  });

  it("covers every page of the dashboard, also the ones without a menu item", () => {
    const all = PAGES.map((page) => page.route.replace(/\[[^\]]+\]/g, "[]"));
    for (const route of dashboardRoutes()) {
      expect(all).toContain(route.replace(/\[[^\]]+\]/g, "[]"));
    }
  });

  it.each(ALL_ROLES)("shows %s only pages they can reach, each with a film from their own account", (role) => {
    const menu = MENU[role].map(({ href }) => href);
    for (const isSaas of [true, false]) {
      for (const { route, guides: shown } of helpFor(PAGES, { role, isSaas })) {
        // Profil has no menu item, but is under everyone's own name.
        const isReachable = route === "/dashboard/profile" || menu.some((href) => route === href || (href !== "/dashboard" && route.startsWith(`${href}/`)));
        // A homeroom teacher gets to Rapor from Penilaian.
        expect(isReachable || (role === "TEACHER" && route.startsWith("/dashboard/report-cards")), `${role} ${route}`).toBe(true);
        expect(shown.length, `${role} ${route}`).toBeGreaterThan(0);
        for (const guide of shown) {
          if (!guide.perRole) expect(guide.as?.toUpperCase(), `${guide.id} for ${role}`).toBe(role);
        }
      }
    }
  });

  it("covers the pages before signing in, and keeps them apart from the dashboard", () => {
    const open = helpFor(PAGES, { isSaas: false }).map((page) => page.route);
    expect(open).toEqual(["/auth", "/change-password", "/onboarding", "/demo"]);
  });
});

describe("recordings", () => {
  it("has unique guide ids", () => {
    const ids = guides.map(({ guide }) => guide.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(guides.flatMap((item) => keysOf(item).map((key) => [key, item.guide] as [string, Guide])))(
    "%s is complete on both devices",
    (key, guide) => {
      for (const device of DEVICES) {
        const recording = read(key, device);
        expect(recording.steps.length).toBe(guide.steps.length);
        const files = [recording.first, ...recording.steps.flat().flatMap((beat) => [beat.img?.[0], beat.pre?.[0]])];
        for (const file of files) {
          if (file) expect(fs.existsSync(path.join(FOLDER, key, device, file)), `${key} ${file}`).toBe(true);
        }
        for (const beats of recording.steps) expect(beats.length, `${key} ${device}`).toBeGreaterThan(0);
      }
    },
  );

  it("has no recordings that no guide uses", () => {
    const used = new Set(guides.flatMap(keysOf));
    expect(fs.readdirSync(FOLDER).filter((name) => !name.startsWith(".") && !used.has(name))).toEqual([]);
  });

  it("plays every step in order, with the camera never leaving the screen", () => {
    for (const item of guides) {
      const key = keysOf(item)[0];
      for (const device of DEVICES) {
        const recording = read(key, device);
        const says = item.guide.steps.map(({ say }) => forDevice(say, device));
        const film = makeFilm(recording, says, device);
        expect(film.steps.length).toBe(says.length);
        film.steps.forEach((part, i) => {
          expect(part.to).toBeGreaterThan(part.from);
          expect(stepAt(film, (part.from + part.to) / 2)).toBe(i);
        });
        expect(film.end).toBeLessThan(120_000);
        const aspect = device === "phone" ? 0.7 : 1.6;
        const camera = makeCamera(film, aspect);
        const whole = wholeView(recording.size, aspect);
        for (let t = 0; t <= film.end; t += 500) {
          const view = viewAt(camera, whole, t);
          expect(Number.isFinite(view.x + view.y + view.w), `${key} ${device} ${t}`).toBe(true);
          expect(view.w).toBeLessThanOrEqual(whole.w + 1);
        }
      }
    }
  });
});

describe("finding help", () => {
  const admin = helpFor(PAGES, { role: "ADMIN", isSaas: false });
  const student = helpFor(PAGES, { role: "STUDENT", isSaas: false });

  it("opens on the page that is on screen, also below it and in v2", () => {
    expect(helpAt(admin, "/dashboard/users")?.route).toBe("/dashboard/users");
    expect(helpAt(admin, "/v2/dashboard/users")?.route).toBe("/dashboard/users");
    expect(helpAt(admin, "/dashboard/report-cards/abc")?.route).toBe("/dashboard/report-cards/[classId]");
    expect(helpAt(student, "/dashboard/assignments/abc/work")?.route).toBe("/dashboard/assignments/[id]/work");
    expect(helpAt(student, "/dashboard/somewhere-new")?.route).toBe("/dashboard");
  });

  it("only shows what someone can do", () => {
    const ids = (all: typeof admin) => all.flatMap((page) => page.guides.map((guide) => guide.id));
    expect(ids(student)).not.toContain("users-add-student");
    expect(ids(admin)).toContain("users-add-student");
    expect(ids(admin)).not.toContain("users-invite-school");
    expect(ids(helpFor(PAGES, { role: "ADMIN", isSaas: true }))).toContain("users-invite-school");
  });

  it("lets everyone find what is different for them", () => {
    const idsFor = (role: Role) =>
      helpFor(PAGES, { role, isSaas: false }).flatMap((page) => page.guides.map((guide) => guide.id));
    expect(idsFor("PARENT")).toContain("home-children");
    expect(idsFor("STUDENT")).toEqual(expect.arrayContaining(["forum-own-best", "forum-own-edit"]));
    expect(idsFor("TEACHER")).toEqual(expect.arrayContaining(["calendar-edit-teacher", "notes-own", "report-class-teacher"]));
    expect(idsFor("TEACHER")).not.toContain("calendar-edit");
  });

  it("understands everyday words", () => {
    const first = (all: typeof admin, query: string) => search(all, query)[0]?.guides[0]?.id;
    expect(first(admin, "lupa password")).toBe("users-reset-password");
    expect(first(admin, "tambah murid") ?? first(admin, "menambah murid")).toBe("users-add-student");
    expect(first(student, "logout")).toBe("sign-out");
    expect(search(admin, "zzz")).toEqual([]);
  });
});
