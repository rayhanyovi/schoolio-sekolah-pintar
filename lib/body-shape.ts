/* Bentuk isian yang sama di semua API, diperiksa sebelum sampai ke database.
   Tanpa ini nilai yang salah jenisnya berakhir sebagai galat server. */

const REQUIRED_TEXT = new Set(["name", "title", "content", "text"]);
const TEXT = new Set([...REQUIRED_TEXT, "code", "color", "description", "room", "rubric"]);

const isDate = (value: unknown) =>
  typeof value === "string" && !Number.isNaN(new Date(value).getTime());

const isFine = (key: string, value: unknown) => {
  if (value === undefined) return true;
  if (value === null) return !REQUIRED_TEXT.has(key);
  if (key.endsWith("Ids")) {
    return Array.isArray(value) && value.every((id) => typeof id === "string" && id);
  }
  if (key.endsWith("Id") || TEXT.has(key)) return typeof value === "string";
  if (/^date$|Date$/.test(key)) return value === "" || isDate(value);
  if (key === "hoursPerWeek") return Number.isInteger(value) && Number(value) >= 0;
  if (/^is[A-Z]/.test(key)) return typeof value === "boolean";
  return true;
};

/** Nama isian pertama yang jenisnya salah, atau null. */
export const findBadField = (body: Record<string, unknown>) =>
  Object.keys(body).find((key) => !isFine(key, body[key])) ?? null;

/** Nama saringan pertama di alamat yang nilainya tidak dikenal, atau null. */
export const findBadFilter = (
  params: URLSearchParams,
  { enums = {}, dates = [] }: { enums?: Record<string, object>; dates?: string[] },
) =>
  Object.keys(enums).find((key) => {
    const value = params.get(key);
    return Boolean(value) && !Object.hasOwn(enums[key], value as string);
  }) ??
  dates.find((key) => Boolean(params.get(key)) && !isDate(params.get(key))) ??
  null;
