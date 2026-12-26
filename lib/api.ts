import { findBadField, findBadFilter } from "@/lib/body-shape";
import { NextResponse } from "next/server";
import { requireAuth as resolveAuthSession } from "@/lib/server-auth";
import { Role } from "@/lib/constants";
import { ActorContext, hasAnyRole, toActorContext } from "@/lib/authz";
import { isSessionCurrent } from "@/lib/session-validity";
import { monitorApiError } from "@/lib/error-monitoring";
import { ZodType, z } from "zod";

// Route handlers that call parseJsonRecordBody perform field-level validation locally.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseJsonRecord = Record<string, any>;

export const isMockEnabled = () => process.env.DEBUG_WITH_MOCK_DATA === "true";

export const jsonOk = <T>(data: T, init?: ResponseInit) =>
  NextResponse.json({ data }, init);

type JsonErrorOptions = {
  details?: unknown;
};

export const jsonError = (
  code: string,
  message: string,
  status = 400,
  options: JsonErrorOptions = {},
) => {
  const severity = monitorApiError({ code, message, status });
  const error = {
    code,
    message,
    severity,
    ...(options.details === undefined ? {} : { details: options.details }),
  };
  return NextResponse.json({ error }, { status });
};

export const parseNumber = (value: string | null) => {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const requireAuth = async (
  request: Request,
): Promise<ActorContext | NextResponse> => {
  const session = await resolveAuthSession(request);
  if (!session || !(await isSessionCurrent(session))) {
    return jsonError("UNAUTHORIZED", "Kamu perlu masuk dulu", 401);
  }
  return toActorContext(session);
};

export const requireRole = (
  actor: ActorContext,
  roles: Role[],
): NextResponse | null => {
  if (hasAnyRole(actor, roles)) return null;
  return jsonError(
    "FORBIDDEN",
    "Kamu tidak punya akses untuk melakukan ini",
    403,
  );
};

export const requireSchoolContext = (
  actor: ActorContext,
): string | NextResponse => {
  if (!actor.schoolId) {
    return jsonError(
      "FORBIDDEN",
      "Akun belum tergabung ke sekolah",
      403,
    );
  }
  return actor.schoolId;
};

const toValidationMessage = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Payload tidak valid";

export const parseJsonBody = async <T>(
  request: Request,
  schema: ZodType<T>,
): Promise<T | NextResponse> => {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("VALIDATION_ERROR", "Body JSON tidak valid", 400, {
      details: { reason: "invalid_json" },
    });
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      toValidationMessage(parsed.error),
      400,
      {
        details: {
          reason: "schema_validation_failed",
          issues: parsed.error.issues.map((issue) => ({
            code: issue.code,
            message: issue.message,
            path: issue.path.map(String),
          })),
        },
      },
    );
  }
  return parsed.data;
};

export const parseJsonRecordBody = async (
  request: Request,
): Promise<LooseJsonRecord | NextResponse> => {
  const body = await parseJsonBody(request, z.record(z.unknown()));
  if (body instanceof NextResponse) return body;
  const field = findBadField(body);
  return field
    ? jsonError("VALIDATION_ERROR", `Isian ${field} tidak valid`, 400)
    : (body as LooseJsonRecord);
};

/** Menolak saringan yang nilainya tidak dikenal, mis. ?type=NGACO. */
export const rejectBadFilter = (
  request: Request,
  rules: Parameters<typeof findBadFilter>[1],
) => {
  const field = findBadFilter(new URL(request.url).searchParams, rules);
  return field
    ? jsonError("VALIDATION_ERROR", `Saringan ${field} tidak valid`, 400)
    : null;
};

export const parseJsonRecordBodyAllowEmpty = async (
  request: Request,
): Promise<LooseJsonRecord | NextResponse> => {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonError("VALIDATION_ERROR", "Body JSON tidak valid", 400, {
      details: { reason: "invalid_json" },
    });
  }

  if (!rawBody.trim()) {
    return {};
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonError("VALIDATION_ERROR", "Body JSON tidak valid", 400, {
      details: { reason: "invalid_json" },
    });
  }

  const parsed = z.record(z.unknown()).safeParse(payload);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      toValidationMessage(parsed.error),
      400,
      {
        details: {
          reason: "schema_validation_failed",
          issues: parsed.error.issues.map((issue) => ({
            code: issue.code,
            message: issue.message,
            path: issue.path.map(String),
          })),
        },
      },
    );
  }
  return parsed.data;
};

export const parseJsonRecordArrayBody = (
  request: Request,
): Promise<LooseJsonRecord[] | NextResponse> =>
  parseJsonBody(request, z.array(z.record(z.unknown()))) as Promise<
    LooseJsonRecord[] | NextResponse
  >;
