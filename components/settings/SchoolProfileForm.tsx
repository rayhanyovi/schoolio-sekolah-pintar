"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormPart } from "@/components/ui/form-part";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { updateSchoolProfile } from "@/lib/handlers/settings";
import type { SchoolProfileSummary } from "@/lib/schemas";

type Field = [
  key: "name" | "principalName" | "schoolCode" | "phone" | "email" | "website",
  label: string,
  type: string,
  isWide?: boolean,
];
const ABOUT: Field[] = [
  ["name", "Nama sekolah", "text", true],
  ["principalName", "Kepala sekolah", "text"],
  ["schoolCode", "Kode sekolah", "text"],
];
const CONTACT: Field[] = [
  ["email", "Email", "email", true],
  ["phone", "Telepon", "tel"],
  ["website", "Situs web", "text"],
];

export function SchoolProfileForm({
  school,
}: {
  school: SchoolProfileSummary;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState(school);
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.address.trim() || !form.email.trim()) {
      setProblem("Nama, alamat, dan email sekolah wajib diisi.");
      return;
    }
    setProblem("");
    setIsSaving(true);
    try {
      setForm(await updateSchoolProfile(form));
      toast({ title: "Profil sekolah disimpan" });
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Profil belum tersimpan.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const input = ([key, label, type, isWide]: Field) => (
    <div key={key} className={isWide ? "wide space-y-2" : "space-y-2"}>
      <Label htmlFor={`school-${key}`}>{label}</Label>
      <Input
        id={`school-${key}`}
        type={type}
        value={form[key] ?? ""}
        onChange={(event) =>
          setForm((now) => ({ ...now, [key]: event.target.value }))
        }
      />
    </div>
  );

  return (
    <form className="sheet in-parts" onSubmit={save} noValidate>
      <FormPart title="Sekolah" hint="Nama ini tampil di rapor.">
        {ABOUT.map(input)}
      </FormPart>
      <FormPart title="Kontak">
        {CONTACT.map(input)}
        <div className="wide space-y-2">
          <Label htmlFor="school-address">Alamat</Label>
          <Textarea
            id="school-address"
            value={form.address}
            rows={2}
            onChange={(event) =>
              setForm((now) => ({ ...now, address: event.target.value }))
            }
          />
        </div>
      </FormPart>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <Button type="submit" disabled={isSaving}>
        Simpan
      </Button>
    </form>
  );
}
