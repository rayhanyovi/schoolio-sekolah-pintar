import type { Action, Ask, Guide, PerDevice, Step, Target } from "./types";

/* Kata-kata untuk menulis panduan di folder guides. */

export const click = (on: PerDevice<Target>): Action => ({ do: "click", on });
export const type = (on: Target, text: string): Action => ({ do: "type", on, text });
export const pick = (on: Target, option: string): Action => ({ do: "pick", on, option });
export const file = (on: Target, name: string): Action => ({ do: "file", on, name });
export const look = (on: PerDevice<Target>): Action => ({ do: "look", on });
/** Pindah halaman lewat menu: di samping pada komputer, di bawah pada HP. */
export const menu = (page: string): Action => ({ do: "menu", page });

export const css = (selector: string, text?: string): Target => ({ css: selector, text });
/** Tombol di sebuah baris, dikenali dari tulisan lain di baris itu. */
export const inRow = (name: string, button: string): Target => ({
  css: ".list-row :is(a, button)",
  text: button,
  near: name,
});
/** Tombol titik tiga di ujung sebuah baris. */
export const dots = (about: string): Target => ({
  css: `[aria-label^="Pilihan untuk ${about}"]`,
});
/** Komputer dulu, lalu HP. */
export const on = <T>(desktop: T, phone: T) => ({ desktop, phone });

/** Hanya dilakukan di komputer, atau hanya di HP. */
export const desktop = (act: Action): Action => ({ ...act, for: "desktop" });
export const phone = (act: Action): Action => ({ ...act, for: "phone" });

/** Sebuah kotak di halaman, dikenali dari judulnya. */
export const box = (title: string): Target => ({ css: ".dash .box", text: title });
export const tab = (name: string): Target => ({ css: "[role=tab]", text: name });
/** Sebuah baris di daftar, dikenali dari nama di depannya. */
export const row = (name: string): Target => ({ css: ".list-row", text: name });

export const step = (say: PerDevice<string>, ...acts: Action[]): Step => ({ say, acts });

export const guide = (
  id: string,
  title: string,
  where: Pick<Guide, "at" | "as"> & Partial<Pick<Guide, "roles" | "perRole" | "only">>,
  ...steps: Step[]
): Guide => ({ id, title, ...where, steps });

/** Sama di setiap halaman yang punya pilihan anak. */
export const OTHER_CHILD: Ask = {
  q: "Anakku lebih dari satu. Bagaimana melihat yang lain?",
  a: "Tekan nama anak di bagian atas halaman, lalu pilih anak yang lain. Kalau namanya belum ada, hubungkan dulu di halaman Profil.",
  roles: ["PARENT"],
};
