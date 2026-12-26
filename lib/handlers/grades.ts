import { z } from "zod";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import {
  gradeListSchema,
  gradeSummaryListSchema,
  gradeWeightListSchema,
  gradeWeightSchema,
  ownReportCardSchema,
  reportCardClassSchema,
  reportCardDetailSchema,
} from "@/lib/schemas";

export type GradePayload = Record<string, unknown>;

export type ListGradesParams = {
  classId?: string;
  subjectId?: string;
  studentId?: string;
  termId?: string;
};

export const listGrades = async (params?: ListGradesParams) =>
  gradeListSchema.parse(await apiGet("/api/grades", params));

export const getGradesSummary = async (params?: {
  classId?: string;
  subjectId?: string;
  semester?: string;
}) => gradeSummaryListSchema.parse(await apiGet("/api/grades/summary", params));

export const listGradeWeights = async (params?: {
  classId?: string;
  subjectId?: string;
  semester?: string;
}) => gradeWeightListSchema.parse(await apiGet("/api/grades/weights", params));

export const upsertGradeWeight = async (payload: {
  subjectId: string;
  classId: string;
  semester: string;
  homeworkWeight: number;
  quizWeight: number;
  examWeight: number;
  practicalWeight: number;
}) => gradeWeightSchema.parse(await apiPatch("/api/grades/weights", payload));

export const listReportCardClasses = async (academicYearId?: string) =>
  z
    .array(reportCardClassSchema)
    .parse(await apiGet("/api/grades/report-cards", { academicYearId }));

export const getClassReportCards = async (classId: string) =>
  reportCardDetailSchema.parse(
    await apiGet(`/api/grades/report-cards/${classId}`)
  );

export const listOwnReportCards = async (studentId?: string) =>
  z
    .array(ownReportCardSchema)
    .parse(await apiGet("/api/grades/report-cards/mine", { studentId }));

export const publishReportCards = async (classId: string) =>
  apiPost("/api/grades/report-cards", { classId });
