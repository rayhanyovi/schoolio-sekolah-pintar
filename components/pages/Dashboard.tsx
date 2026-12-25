"use client";

import { AdminHome } from "@/components/dash/AdminHome";
import { firstName } from "@/components/dash/day";
import { ParentHome } from "@/components/dash/ParentHome";
import { StudentHome } from "@/components/dash/StudentHome";
import { TeacherHome } from "@/components/dash/TeacherHome";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";

const HOMES = {
  [ROLES.ADMIN]: AdminHome,
  [ROLES.TEACHER]: TeacherHome,
  [ROLES.STUDENT]: StudentHome,
  [ROLES.PARENT]: ParentHome,
};

/** The first page after signing in: the day's news for this person. */
export default function Dashboard() {
  const { role, userId = "", userName } = useRoleContext();
  const Home = HOMES[role];
  return (
    <Home
      key={`${role} ${userId}`}
      userId={userId}
      name={firstName(userName)}
    />
  );
}
