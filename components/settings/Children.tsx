"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { List, Row } from "@/components/dash/List";
import { PersonMark } from "@/components/dash/marks";
import { Button } from "@/components/ui/button";
import { FormPart } from "@/components/ui/form-part";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSave } from "@/hooks/use-save";
import { useToast } from "@/hooks/use-toast";
import { linkOnboardingChild } from "@/lib/handlers/auth";
import { listClasses } from "@/lib/handlers/classes";
import { listParentChildren } from "@/lib/handlers/users";

/** The parent's children, and a place to add another. */
export function Children({ userId }: { userId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = ["home", userId, "children"];
  const { data } = useQuery({
    queryKey,
    queryFn: () => listParentChildren({ includeAllAcademicYears: true }),
  });
  const { data: classes } = useQuery({
    queryKey: ["classes", userId],
    queryFn: () => listClasses(),
  });
  const [studentId, setStudentId] = useState("");
  const { isSaving, problem, setProblem, save } = useSave(
    "Belum terhubung. Coba lagi sebentar.",
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const id = studentId.trim();
    if (!id) {
      setProblem("Isi ID siswanya dulu.");
      return;
    }
    if (data?.some((child) => child.id === id)) {
      setProblem("Anak ini sudah terhubung.");
      return;
    }
    void save(async () => {
      const { child } = await linkOnboardingChild(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["home", userId] }),
        queryClient.invalidateQueries({ queryKey: ["children", userId] }),
      ]);
      setStudentId("");
      toast({ title: `${child.name} terhubung ke akunmu` });
    });
  };

  return (
    <div className="space-y-6">
      {data && data.length > 0 && (
        <List>
          {data.map((child) => (
            <Row
              key={child.id}
              before={<PersonMark name={child.name} />}
              title={child.name}
              detail={[
                classes?.find(
                  (item) => item.id === child.studentProfile?.classId,
                )?.name,
              ]}
            />
          ))}
        </List>
      )}
      <form className="sheet in-parts" onSubmit={submit} noValidate>
        <FormPart
          title="Tambah anak"
          hint="Kalau anakmu lebih dari satu di sekolah ini."
        >
          <div className="wide space-y-2">
            <Label htmlFor="child-id">ID siswa</Label>
            <Input
              id="child-id"
              value={studentId}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="child-id-hint"
              onChange={(event) => setStudentId(event.target.value)}
            />
            <p id="child-id-hint" className="text-muted-foreground">
              Ada di halaman Profil akun anak.
            </p>
          </div>
        </FormPart>
        <p role="alert" className="text-destructive empty:hidden">
          {problem}
        </p>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Menghubungkan..." : "Hubungkan"}
        </Button>
      </form>
    </div>
  );
}
