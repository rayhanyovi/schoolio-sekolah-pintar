import type { Role } from "@/lib/constants";
import type { Ask, Guide, HelpPage, PerRole } from "./types";

export type Viewer = {
  /** Undefined untuk orang yang belum masuk. */
  role?: Role;
  isSaas: boolean;
};

/** Halaman bantuan yang sudah disesuaikan untuk satu orang. */
export type Help = { route: string; title: string; about: string; guides: Guide[]; asks: Ask[] };

const parts = (path: string) => path.split("/").filter(Boolean);

const isSame = (route: string, path: string) => {
  const [a, b] = [parts(route), parts(path)];
  return a.length === b.length && a.every((part, i) => part.startsWith("[") || part === b[i]);
};

const say = (text: PerRole<string>, role?: Role) =>
  typeof text === "string" ? text : ((role && text[role]) ?? Object.values(text)[0] ?? "");

const fits = (item: { roles?: readonly Role[]; only?: Guide["only"] }, { role, isSaas }: Viewer) =>
  (!item.roles || (role !== undefined && item.roles.includes(role))) &&
  // Halaman demo hanya bisa dibuka kalau demonya ada.
  (!item.only || item.only === "demo" || item.only === (isSaas ? "saas" : "self_host"));

/** Semua bantuan yang berguna untuk orang ini, urut seperti menunya. */
export const helpFor = (pages: HelpPage[], viewer: Viewer): Help[] =>
  pages
    .filter((page) => fits(page, viewer) && page.route.startsWith("/dashboard") === Boolean(viewer.role))
    .map((page) => ({
      route: page.route,
      title: say(page.title, viewer.role),
      about: say(page.about, viewer.role),
      guides: page.guides.filter((guide) => fits(guide, viewer)),
      asks: page.asks.filter((ask) => fits(ask, viewer)),
    }));

/** Bantuan untuk alamat ini, atau untuk halaman di atasnya kalau tidak ada. */
export function helpAt(all: Help[], path: string): Help | undefined {
  const clean = path.replace(/^\/v2(?=\/)/, "");
  for (let here = parts(clean); here.length; here = here.slice(0, -1)) {
    const found = all.find((page) => isSame(page.route, here.join("/")));
    if (found) return found;
  }
  return all[0];
}

/* ---- mencari ---- */

/** Kata lain yang sering dipakai orang, dan kata yang dipakai di panduan. */
const ALSO: Record<string, string> = {
  password: "sandi",
  sandinya: "sandi",
  login: "masuk",
  signin: "masuk",
  logout: "keluar",
  signout: "keluar",
  register: "daftar",
  delete: "hapus",
  menghapus: "hapus",
  edit: "ubah",
  mengubah: "ubah",
  ganti: "ganti",
  upload: "unggah",
  download: "unduh",
  raport: "rapor",
  murid: "siswa",
  ortu: "orang tua",
  wali: "wali",
  pr: "tugas",
  hp: "telepon",
  print: "cetak",
  ngeprint: "cetak",
  mapel: "pelajaran",
  ujian: "tugas",
  jadwalnya: "jadwal",
  izin: "izin",
  absen: "absen",
  presensi: "absen",
};
const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => ALSO[word] ?? word);

const textOf = (guide: Guide) =>
  guide.steps.map(({ say }) => (typeof say === "string" ? say : say.desktop)).join(" ");

export type Found = { page: Help; guides: Guide[]; asks: Ask[] };

/** Semua katanya harus ada. Yang cocok di judulnya ditampilkan lebih dulu. */
export function search(all: Help[], query: string): Found[] {
  const wanted = words(query);
  if (!wanted.length) return [];
  const has = (text: string) => {
    const low = text.toLowerCase();
    return wanted.every((word) => low.includes(word));
  };
  return all
    .map((page) => {
      const guides = page.guides
        .map((guide) => ({
          guide,
          rank: has(guide.title) ? 3 : has(`${page.title} ${guide.title}`) ? 2 : has(`${page.title} ${guide.title} ${textOf(guide)}`) ? 1 : 0,
        }))
        .filter(({ rank }) => rank)
        .sort((a, b) => b.rank - a.rank);
      const asks = page.asks.filter(({ q, a }) => has(`${page.title} ${q} ${a}`));
      return { page, guides: guides.map(({ guide }) => guide), asks, rank: guides[0]?.rank ?? 0 };
    })
    .filter(({ guides, asks }) => guides.length || asks.length)
    .sort((a, b) => b.rank - a.rank);
}
