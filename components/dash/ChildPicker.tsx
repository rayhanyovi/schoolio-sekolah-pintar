"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import { listParentChildren } from "@/lib/handlers/users";

/**
 * Siswa yang datanya sedang dilihat: dirinya sendiri, atau anak yang dipilih
 * orang tuanya. Selalu menunjuk siswa yang benar-benar ada di daftar.
 */
export function useViewedStudent() {
  const { role, userId = "" } = useRoleContext();
  const isParent = role === ROLES.PARENT;
  // Anak yang dipilih tetap sama saat pindah halaman.
  const storageKey = `schoolio-child-${userId}`;
  const [picked, setPicked] = useState("");
  const pickedId =
    picked ||
    (isParent && typeof window !== "undefined"
      ? (window.sessionStorage.getItem(storageKey) ?? "")
      : "");
  const pick = (id: string) => {
    window.sessionStorage.setItem(storageKey, id);
    setPicked(id);
  };
  const query = useQuery({
    queryKey: ["children", userId],
    queryFn: () => listParentChildren(),
    enabled: isParent && Boolean(userId),
    staleTime: 0,
  });
  const children = query.data ?? [];
  const child = children.find((item) => item.id === pickedId) ?? children[0];
  return {
    children,
    pick,
    studentId: isParent ? (child?.id ?? "") : userId,
    /** Kelas anaknya. Undefined untuk siswa: server sudah membatasi kelasnya. */
    classId: isParent ? (child?.studentProfile?.classId ?? null) : undefined,
    hasNoChildren: isParent && query.isSuccess && !children.length,
    error: query.error,
  };
}

/** Hanya tampil kalau memang ada lebih dari satu anak untuk dipilih. */
export function ChildPicker({
  children,
  studentId,
  pick,
}: Pick<
  ReturnType<typeof useViewedStudent>,
  "children" | "studentId" | "pick"
>) {
  if (children.length < 2) return null;
  return (
    <Select value={studentId} onValueChange={pick}>
      <SelectTrigger className="w-full sm:w-[240px]" aria-label="Pilih anak">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {children.map((child) => (
          <SelectItem key={child.id} value={child.id}>
            {child.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const NO_CHILDREN =
  "Akun ini belum terhubung ke siswa. Tambahkan anakmu di Profil, atau minta admin sekolah";
