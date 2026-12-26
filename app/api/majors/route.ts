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
import { mockMajors } from "@/lib/mockData";
import { orConflict } from "@/lib/unique";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    return jsonOk(mockMajors);
  }

  const rows = await prisma.major.findMany({
    where: { schoolId },
    orderBy: { code: "asc" },
  });

  return jsonOk(rows);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const rawCode = typeof body?.code === "string" ? body.code.trim() : "";
  if (!rawCode) {
    return jsonError("VALIDATION_ERROR", "code is required");
  }

  const code = rawCode.toUpperCase();
  const name =
    typeof body?.name === "string" && body.name.trim()
      ? body.name.trim()
      : code;
  const description =
    typeof body?.description === "string" && body.description.trim()
      ? body.description.trim()
      : null;

  const row = await orConflict(
    () => prisma.major.create({ data: { schoolId, code, name, description } }),
    `Kode ${code} sudah dipakai jurusan lain.`
  );
  if (row instanceof Response) return row;

  return jsonOk(row, { status: 201 });
}
