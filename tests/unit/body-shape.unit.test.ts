import { describe, expect, it } from "vitest";
import { findBadField, findBadFilter } from "@/lib/body-shape";

describe("findBadField", () => {
  it("menerima isian yang wajar", () => {
    expect(
      findBadField({
        name: "X TKR 1",
        classId: null,
        teacherIds: ["a"],
        date: "2027-01-04",
        endDate: "",
        isPinned: true,
        hoursPerWeek: 2,
        apaSaja: { bebas: 1 },
      }),
    ).toBeNull();
  });

  it.each([
    [{ name: null }, "name"],
    [{ title: 1 }, "title"],
    [{ classId: {} }, "classId"],
    [{ teacherIds: [null] }, "teacherIds"],
    [{ teacherIds: "a" }, "teacherIds"],
    [{ dueDate: "ngaco" }, "dueDate"],
    [{ isPinned: "ya" }, "isPinned"],
    [{ hoursPerWeek: -1 }, "hoursPerWeek"],
  ])("menolak %j", (body, field) => {
    expect(findBadField(body)).toBe(field);
  });
});

describe("findBadFilter", () => {
  const rules = { enums: { type: { HOLIDAY: "HOLIDAY" } }, dates: ["dateFrom"] };
  const check = (query: string) => findBadFilter(new URLSearchParams(query), rules);

  it("menolak nilai yang tidak dikenal", () => {
    expect(check("type=NGACO")).toBe("type");
    expect(check("type=toString")).toBe("type");
    expect(check("dateFrom=9999-99-99")).toBe("dateFrom");
  });

  it("melewati yang benar, kosong, atau tidak dikirim", () => {
    expect(check("type=HOLIDAY&dateFrom=2027-01-04")).toBeNull();
    expect(check("type=&dateFrom=")).toBeNull();
  });
});
