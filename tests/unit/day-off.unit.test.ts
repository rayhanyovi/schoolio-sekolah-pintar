import { describe, expect, it } from "vitest";
import { dayOffReason, holidayOn } from "@/lib/day-off";
import type { AcademicYearSummary, CalendarEventSummary } from "@/lib/schemas";

const day = (value: string) => new Date(`${value}T00:00:00`);
const event = (input: Partial<CalendarEventSummary>) =>
  ({
    id: "e",
    title: "Nyepi",
    type: "HOLIDAY",
    date: day("2027-03-08"),
    classIds: [],
    ...input,
  }) as CalendarEventSummary;
const years = [
  {
    id: "y",
    year: "2026/2027",
    semester: "EVEN",
    startDate: day("2027-01-04"),
    endDate: day("2027-06-30"),
    isActive: true,
  },
] as AcademicYearSummary[];

describe("dayOffReason", () => {
  it("menjelaskan hari di luar semester", () => {
    expect(dayOffReason(day("2026-12-28"), [], years)).toContain("4 Januari 2027");
    expect(dayOffReason(day("2027-01-04"), [], years)).toBe("");
    expect(dayOffReason(day("2027-06-30"), [], years)).toBe("");
    expect(dayOffReason(day("2027-07-01"), [], years)).toContain("selesai");
  });

  it("menyebut nama liburnya", () => {
    expect(dayOffReason(day("2027-03-08"), [event({})], years)).toBe("Libur, Nyepi.");
    expect(dayOffReason(day("2027-03-09"), [event({})], years)).toBe("");
  });

  it("menghitung libur beberapa hari sampai hari terakhirnya", () => {
    const long = event({ endDate: day("2027-03-12") });
    expect(holidayOn(day("2027-03-12"), [long])).toBe(long);
    expect(holidayOn(day("2027-03-13"), [long])).toBeUndefined();
  });

  it("melewati acara biasa dan libur untuk kelas tertentu", () => {
    const events = [event({ type: "ACADEMIC" }), event({ classIds: ["a"] })];
    expect(holidayOn(day("2027-03-08"), events)).toBeUndefined();
  });

  it("tidak menahan apa pun kalau belum ada tahun ajaran aktif", () => {
    expect(dayOffReason(day("2026-12-28"), [], [])).toBe("");
  });
});
