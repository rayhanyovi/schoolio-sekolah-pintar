"use client";

import { Row, RowMenu } from "@/components/dash/List";
import type { Role } from "@/lib/constants";

interface UserCardProps {
  id: string;
  name: string;
  email: string;
  role: Role;
  linkedTo?: string; // For parents: child name. For students: parent name
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onLink?: (id: string) => void;
  onCreateParentInvite?: (id: string) => void;
  onResetPassword?: (id: string) => void;
}

export function UserCard({
  id,
  name,
  email,
  role,
  linkedTo,
  onEdit,
  onDelete,
  onLink,
  onCreateParentInvite,
  onResetPassword,
}: UserCardProps) {
  const isStudent = role === "STUDENT";
  return (
    <Row title={name} detail={[email]}>
      {linkedTo && <span className="count">{linkedTo}</span>}
      <RowMenu
        about={name}
        actions={[
          onEdit && { label: "Ubah", onSelect: () => onEdit(id) },
          onLink &&
            (isStudent || role === "PARENT") && {
              label: isStudent ? "Hubungkan ke orang tua" : "Hubungkan ke anak",
              onSelect: () => onLink(id),
            },
          isStudent &&
            onCreateParentInvite && {
              label: "Buat kode undangan orang tua",
              onSelect: () => onCreateParentInvite(id),
            },
          onResetPassword && {
            label: "Kembalikan kata sandi awal",
            onSelect: () => onResetPassword(id),
          },
          onDelete && {
            label: "Hapus",
            onSelect: () => onDelete(id),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
