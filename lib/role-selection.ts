type RoleState = {
  roleSelectedAt: Date | null;
  onboardingCompletedAt: Date | null;
  schoolId: string | null;
};

/**
 * Hanya pendaftar mandiri yang boleh memilih peran. Akun yang sudah punya sekolah
 * dibuat oleh admin atau lewat undangan, jadi perannya sudah ditentukan.
 */
export const canStillSelectRole = (user: RoleState) =>
  !user.roleSelectedAt && !user.onboardingCompletedAt && !user.schoolId;
