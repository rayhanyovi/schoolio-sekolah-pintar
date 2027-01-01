import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { mockScheduleTemplate } from "@/lib/mockData";
import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slotSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(1).max(60),
    startTime: time,
    endTime: time,
    isBreak: z.boolean().default(false),
  })
  .refine((slot) => slot.endTime > slot.startTime);

const minutes = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
};

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    return jsonOk(mockScheduleTemplate);
  }

  const rows = await prisma.scheduleTemplate.findMany({
    where: { schoolId },
    orderBy: [{ position: "asc" }, { startTime: "asc" }],
  });
  return jsonOk(rows);
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  if (!Array.isArray(body?.templates)) {
    return jsonError("VALIDATION_ERROR", "Daftar jam pelajaran wajib diisi");
  }
  const parsed = z.array(slotSchema).max(40).safeParse(body.templates);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Setiap jam perlu nama, jam mulai, dan jam selesai yang benar.",
      400
    );
  }

  // Daftar yang dikirim adalah daftar lengkapnya: yang tidak ada di situ dihapus.
  // Jadwal menyimpan jamnya sendiri, jadi tidak ikut berubah.
  await prisma.$transaction(async (tx) => {
    const known = new Set(
      (
        await tx.scheduleTemplate.findMany({
          where: { schoolId },
          select: { id: true },
        })
      ).map((row) => row.id)
    );
    const kept = parsed.data.flatMap(({ id }) => (id && known.has(id) ? [id] : []));
    await tx.scheduleTemplate.deleteMany({
      where: { schoolId, id: { notIn: kept } },
    });
    for (const [index, { id, ...slot }] of parsed.data.entries()) {
      const data = {
        ...slot,
        duration: minutes(slot.endTime) - minutes(slot.startTime),
        position: index + 1,
      };
      if (id && known.has(id)) {
        await tx.scheduleTemplate.update({ where: { id }, data });
      } else {
        await tx.scheduleTemplate.create({ data: { schoolId, ...data } });
      }
    }
  });

  const rows = await prisma.scheduleTemplate.findMany({
    where: { schoolId },
    orderBy: [{ position: "asc" }, { startTime: "asc" }],
  });
  return jsonOk(rows);
}
