"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { FormPart } from "@/components/ui/form-part";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSave } from "@/hooks/use-save";
import { useToast } from "@/hooks/use-toast";
import { isEmail } from "@/lib/email";
import { updateUserProfile } from "@/lib/handlers/users";
import type { UserProfileSummary } from "@/lib/schemas";

const toForm = (user: UserProfileSummary) => ({
  name: user.name ?? "",
  email: user.email ?? "",
  phone: user.phone ?? "",
  birthDate: user.birthDate ? format(user.birthDate, "yyyy-MM-dd") : "",
  address: user.address ?? "",
  bio: user.bio ?? "",
});

export function ProfileForm({
  user,
  onSaved,
}: {
  user: UserProfileSummary;
  onSaved: (user: UserProfileSummary) => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState(() => toForm(user));
  const { isSaving, problem, setProblem, save } = useSave(
    "Profil belum tersimpan.",
  );
  const field = (key: keyof typeof form) => ({
    id: key,
    name: key,
    value: form[key],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => setForm((now) => ({ ...now, [key]: event.target.value })),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const [firstName = "", ...rest] = form.name.trim().split(/\s+/);
    if (!firstName) {
      setProblem("Nama wajib diisi.");
      return;
    }
    if (form.email !== (user.email ?? "") && !isEmail(form.email)) {
      setProblem("Emailnya belum benar.");
      return;
    }
    void save(async () => {
      const updated = await updateUserProfile(user.id, {
        name: [firstName, ...rest].join(" "),
        firstName,
        lastName: rest.join(" "),
        email: form.email.trim(),
        phone: form.phone.trim(),
        birthDate: form.birthDate || null,
        address: form.address.trim(),
        bio: form.bio.trim(),
      });
      setForm(toForm(updated));
      onSaved(updated);
      toast({ title: "Profil disimpan" });
    });
  };

  return (
    <form className="sheet in-parts" onSubmit={submit} noValidate>
      <FormPart
        title="Data diri"
        hint="Nama ini yang dilihat orang di sekolah."
      >
        <div className="space-y-2">
          <Label htmlFor="name">Nama lengkap</Label>
          <Input {...field("name")} autoComplete="name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="birthDate">Tanggal lahir</Label>
          <Input {...field("birthDate")} type="date" autoComplete="bday" />
        </div>
      </FormPart>
      <FormPart title="Kontak" hint="Email ini juga kamu pakai untuk masuk." isUneven>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            {...field("email")}
            type="email"
            autoComplete="email"
            spellCheck={false}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Nomor telepon</Label>
          <Input {...field("phone")} type="tel" autoComplete="tel" />
        </div>
        <div className="wide space-y-2">
          <Label htmlFor="address">Alamat</Label>
          <Input {...field("address")} autoComplete="street-address" />
        </div>
      </FormPart>
      <FormPart title="Tentang kamu" hint="Boleh dikosongkan.">
        <Textarea
          {...field("bio")}
          rows={3}
          className="wide"
          aria-label="Tentang kamu"
        />
      </FormPart>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Menyimpan..." : "Simpan"}
      </Button>
    </form>
  );
}
