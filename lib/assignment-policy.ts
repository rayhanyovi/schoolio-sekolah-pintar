type AssignmentLatePolicy = {
  dueDate: Date;
  allowLateSubmission: boolean;
  lateUntil: Date | null;
};

type SubmissionWindowResult = {
  allowed: boolean;
  reason?: string;
};

export const canSubmitAssignmentAt = (
  policy: AssignmentLatePolicy,
  now = new Date()
): SubmissionWindowResult => {
  if (now.getTime() <= policy.dueDate.getTime()) {
    return { allowed: true };
  }

  if (!policy.allowLateSubmission) {
    return {
      allowed: false,
      reason: "Batas waktu tugas ini sudah lewat",
    };
  }

  if (!policy.lateUntil) {
    return {
      allowed: false,
      reason: "Batas waktu tugas ini sudah lewat",
    };
  }

  if (now.getTime() > policy.lateUntil.getTime()) {
    return {
      allowed: false,
      reason: "Batas untuk yang terlambat juga sudah lewat",
    };
  }

  return { allowed: true };
};
