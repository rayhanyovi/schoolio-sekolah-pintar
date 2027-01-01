import type { Role } from "@/lib/constants";

/** Komputer dan HP punya tampilan berbeda, jadi direkam dan kadang dijelaskan sendiri-sendiri. */
export type Device = "desktop" | "phone";
export type PerDevice<T> = T | { desktop: T; phone: T };

/** Tulisan di tombolnya, atau selector CSS. `near` adalah tulisan lain di baris yang sama. */
export type Target = string | { css: string; text?: string; near?: string };

/** Yang dilakukan perekam di aplikasi sungguhan, urut dari atas. */
export type Action = (
  | { do: "click"; on: PerDevice<Target> }
  | { do: "type"; on: Target; text: string }
  | { do: "pick"; on: Target; option: string }
  | { do: "file"; on: Target; name: string }
  | { do: "look"; on: PerDevice<Target> }
  | { do: "menu"; page: string }
) & {
  /** Hanya dilakukan di perangkat ini. */
  for?: Device;
};

export type Step = { say: PerDevice<string>; acts: Action[] };

/** Akun contoh yang dipakai saat merekam. Null untuk halaman sebelum masuk. */
export type Actor = "admin" | "teacher" | "student" | "parent" | "firstday" | "newcomer" | null;

export type Guide = {
  id: string;
  title: string;
  /** Kosong berarti semua yang bisa membuka halamannya. */
  roles?: readonly Role[];
  /** Direkam satu kali untuk tiap peran, karena tampilannya berbeda. */
  perRole?: boolean;
  /** Tempat rekamannya mulai. */
  at: string;
  as: Actor;
  steps: Step[];
  /** Hanya ada kalau Schoolio dipasang dengan cara ini. */
  only?: "saas" | "self_host" | "demo";
};

export type Ask = { q: string; a: string; roles?: readonly Role[]; only?: Guide["only"] };

export type HelpPage = {
  /** Alamat halamannya; bagian dalam kurung siku boleh apa saja. */
  route: string;
  title: PerRole<string>;
  /** Untuk apa halaman ini, dalam satu atau dua kalimat. */
  about: PerRole<string>;
  roles?: readonly Role[];
  guides: Guide[];
  asks: Ask[];
};
export type PerRole<T> = T | Partial<Record<Role, T>>;

/* ---- hasil rekaman, dibaca pemutarnya ---- */

/** x, y, lebar, tinggi, dalam piksel aplikasi. */
export type Box = [number, number, number, number];
/** Bagian layar yang berubah: nama berkas, lalu tempatnya. */
export type Patch = [file: string, ...Box];

export type Beat = {
  do: "click" | "type" | "look" | "scroll";
  box: Box;
  /** Layar sesudahnya. Kosong kalau tidak ada yang berubah. */
  img?: Patch;
  /** Jendela atau menu yang terbuka karenanya. */
  to?: Box;
  /** Layar saat kolomnya sudah dipilih tapi belum diisi. */
  pre?: Patch;
  /** Baris tulisan yang diketik. */
  rows?: Box[];
  /** Sejauh mana isinya bergeser. */
  by?: number;
};

export type Recording = {
  size: [number, number];
  first: string;
  steps: Beat[][];
};
