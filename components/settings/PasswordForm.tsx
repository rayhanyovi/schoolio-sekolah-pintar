"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormPart } from "@/components/ui/form-part";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSave } from "@/hooks/use-save";
import { useToast } from "@/hooks/use-toast";
import { changePassword } from "@/lib/handlers/auth";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };
const FIELDS = [
  ["currentPassword", "Kata sandi sekarang", "current-password"],
  ["newPassword", "Kata sandi baru", "new-password"],
  ["confirmPassword", "Ulangi kata sandi baru", "new-password"],
] as const;

export function PasswordForm() {
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [isShown, setIsShown] = useState(false);
  const { isSaving, problem, setProblem, save } = useSave(
    "Kata sandi belum terganti.",
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.currentPassword) {
      setProblem("Isi kata sandi yang sekarang dulu.");
      return;
    }
    if (form.newPassword.length < 8) {
      setProblem("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setProblem("Dua kata sandi barunya belum sama.");
      return;
    }
    void save(async () => {
      await changePassword(form);
      setForm(EMPTY);
      toast({ title: "Kata sandi diganti" });
    });
  };

  return (
    <form className="sheet in-parts" onSubmit={submit} noValidate>
      <FormPart title="Ganti kata sandi" hint="Minimal 8 karakter.">
        {FIELDS.map(([key, label, autoComplete]) => (
          <div
            key={key}
            className={
              key === "currentPassword" ? "wide space-y-2" : "space-y-2"
            }
          >
            <Label htmlFor={key}>{label}</Label>
            <Input
              id={key}
              name={key}
              type={isShown ? "text" : "password"}
              autoComplete={autoComplete}
              value={form[key]}
              onChange={(event) =>
                setForm((now) => ({ ...now, [key]: event.target.value }))
              }
            />
          </div>
        ))}
        <label className="wide flex cursor-pointer items-center gap-3">
          <Checkbox
            checked={isShown}
            onCheckedChange={(value) => setIsShown(value === true)}
          />
          Tampilkan kata sandi
        </label>
      </FormPart>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Menyimpan..." : "Ganti kata sandi"}
      </Button>
    </form>
  );
}
