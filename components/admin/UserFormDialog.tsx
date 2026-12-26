"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES, type Role } from "@/lib/constants";
import type { ClassSummary, UserSummary } from "@/lib/schemas";
import { STUDENT_STATUSES } from "@/lib/student-status";

export interface UserFormData {
  id?: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  classId: string | null;
  gender: string | null;
  status: string;
  childIds: string[];
}

const NO_CLASS = "none";

export function emptyUser(role: Role): UserFormData {
  return {
    name: "",
    email: "",
    phone: "",
    role,
    classId: null,
    gender: null,
    status: "ACTIVE",
    childIds: [],
  };
}

function UserForm({
  user,
  classes,
  students,
  onSubmit,
  onClose,
}: {
  user: UserFormData;
  classes: ClassSummary[];
  students: UserSummary[];
  onSubmit: (data: UserFormData) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(user);
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const change = (next: Partial<UserFormData>) =>
    setForm((now) => ({ ...now, ...next }));

  const found = students.filter((student) =>
    student.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      setProblem("Nama dan email wajib diisi.");
      return;
    }
    setProblem("");
    setIsSaving(true);
    try {
      await onSubmit(form);
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Data belum tersimpan.",
      );
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="user-name">Nama lengkap</Label>
        <Input
          id="user-name"
          value={form.name}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="user-email">Email untuk masuk</Label>
          <Input
            id="user-email"
            type="email"
            value={form.email}
            autoComplete="off"
            onChange={(event) => change({ email: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="user-phone">Nomor telepon</Label>
          <Input
            id="user-phone"
            type="tel"
            value={form.phone}
            autoComplete="off"
            onChange={(event) => change({ phone: event.target.value })}
          />
        </div>

        {form.role === ROLES.STUDENT && (
          <>
            <div className="space-y-2">
              <Label htmlFor="user-class">Kelas</Label>
              <Select
                value={form.classId ?? NO_CLASS}
                onValueChange={(value) =>
                  change({ classId: value === NO_CLASS ? null : value })
                }
              >
                <SelectTrigger id="user-class">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CLASS}>Belum punya kelas</SelectItem>
                  {classes.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="user-gender">Jenis kelamin</Label>
              <Select
                value={form.gender ?? ""}
                onValueChange={(value) => change({ gender: value })}
              >
                <SelectTrigger id="user-gender">
                  <SelectValue placeholder="Belum diisi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MALE">Laki-laki</SelectItem>
                  <SelectItem value="FEMALE">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.id && (
              <div className="space-y-2">
                <Label htmlFor="user-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => change({ status: value })}
                >
                  <SelectTrigger id="user-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STUDENT_STATUSES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}
      </div>

      {form.role === ROLES.PARENT && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Anaknya di sekolah ini
            {form.childIds.length > 0 && `, ${form.childIds.length} dipilih`}
          </legend>
          <Input
            aria-label="Cari siswa"
            placeholder="Cari nama siswa"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <ScrollArea className="h-[200px] rounded-xl border px-3 py-1">
            {found.map((student) => (
              <label
                key={student.id}
                className="flex min-h-11 cursor-pointer items-center gap-3"
              >
                <Checkbox
                  checked={form.childIds.includes(student.id)}
                  onCheckedChange={(checked) =>
                    change({
                      childIds: checked
                        ? [...form.childIds, student.id]
                        : form.childIds.filter((id) => id !== student.id),
                    })
                  }
                />
                {student.name}
              </label>
            ))}
            {found.length === 0 && (
              <p className="py-3 text-muted-foreground">
                Tidak ada siswa dengan nama itu.
              </p>
            )}
          </ScrollArea>
        </fieldset>
      )}

      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={isSaving}>
          Simpan
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UserFormDialog({
  user,
  title,
  description,
  classes,
  students,
  onSubmit,
  onClose,
}: {
  /** Null while the form is closed. */
  user: UserFormData | null;
  title: string;
  description: string;
  classes: ClassSummary[];
  students: UserSummary[];
  /** Rejects with the reason when it could not be saved. */
  onSubmit: (data: UserFormData) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {user && (
          <UserForm
            key={user.id ?? "new"}
            user={user}
            classes={classes}
            students={students}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
