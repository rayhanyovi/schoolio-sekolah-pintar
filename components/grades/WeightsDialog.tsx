"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSave } from "@/hooks/use-save";
import {
  COMPONENTS,
  COMPONENT_LABEL,
  type Component,
  type Weights,
} from "@/lib/grading";

/** How much each kind of work counts. The four always add up to 100. */
export function WeightsDialog({
  subject,
  weights,
  onSave,
  onClose,
}: {
  subject: string;
  weights: Weights;
  onSave: (weights: Weights) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(
    () =>
      Object.fromEntries(
        COMPONENTS.map((key) => [key, String(weights[key])]),
      ) as Record<Component, string>,
  );
  const { isSaving, problem, setProblem, save } = useSave(
    "Bobot belum tersimpan.",
  );
  const total = COMPONENTS.reduce(
    (sum, key) => sum + (Number(form[key]) || 0),
    0,
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (total !== 100) {
      setProblem("Jumlahnya harus tepat 100%.");
      return;
    }
    void save(() =>
      onSave(
        Object.fromEntries(
          COMPONENTS.map((key) => [key, Number(form[key]) || 0]),
        ) as Weights,
      ),
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Bobot nilai {subject}</DialogTitle>
          <DialogDescription>
            Nilai akhir langsung dihitung ulang. Jenis yang belum ada nilainya
            tidak ikut dihitung.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {COMPONENTS.map((key) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={`weight-${key}`}>
                  {COMPONENT_LABEL[key]} (%)
                </Label>
                <Input
                  id={`weight-${key}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={form[key]}
                  onChange={(event) =>
                    setForm((now) => ({ ...now, [key]: event.target.value }))
                  }
                />
              </div>
            ))}
          </div>
          <p aria-live="polite">
            Jumlah: <b>{total}%</b>
          </p>
          <FormFooter
            problem={problem}
            isSaving={isSaving}
            onCancel={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
