"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { updateSchoolProfile } from "@/lib/handlers/settings";
import type { SchoolProfileSummary } from "@/lib/schemas";

const FIELDS = [
  ["name", "Nama sekolah", "text"],
  ["principalName", "Kepala sekolah", "text"],
  ["schoolCode", "Kode sekolah", "text"],
  ["phone", "Telepon", "tel"],
  ["email", "Email", "email"],
  ["website", "Situs web", "text"],
] as const;

export function SchoolProfileForm({ school }: { school: SchoolProfileSummary }) {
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

  return (
    <form className="sheet" onSubmit={save} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(([key, label, type]) => (
          <div key={key} className="space-y-2">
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
        ))}
      </div>
      <div className="space-y-2">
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
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <Button type="submit" disabled={isSaving}>
        Simpan
      </Button>
    </form>
  );
}
