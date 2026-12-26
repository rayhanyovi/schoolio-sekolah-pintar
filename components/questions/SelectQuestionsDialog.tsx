"use client";

import { useState } from "react";
import {
  inPickedOrder,
  QuestionPicker,
  sumPoints,
} from "@/components/questions/QuestionPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { QuestionSummary, SubjectSummary } from "@/lib/schemas";

type PickerProps = {
  questions: QuestionSummary[];
  subjects: SubjectSummary[];
  /** Soal yang sudah terpasang. */
  current: string[];
  startSubject?: string;
  onSelect: (questions: QuestionSummary[]) => void;
};

function Picker({
  current,
  onSelect,
  onClose,
  ...picker
}: PickerProps & { onClose: () => void }) {
  const [ids, setIds] = useState(current);
  const picked = inPickedOrder(picker.questions, ids);
  return (
    <>
      <QuestionPicker {...picker} chosen={ids} onChange={setIds} />
      <p aria-live="polite">
        {picked.length} soal dipilih, {sumPoints(picked)} poin.
      </p>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={!picked.length}
          onClick={() => {
            onSelect(picked);
            onClose();
          }}
        >
          Pakai {picked.length} soal
        </Button>
      </DialogFooter>
    </>
  );
}

/** Isinya dibuat baru setiap dibuka, jadi pilihan yang dibatalkan tidak terbawa. */
export function SelectQuestionsDialog({
  open,
  onOpenChange,
  ...picker
}: PickerProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pilih soal</DialogTitle>
          <DialogDescription>
            Siswa mengerjakannya menurut urutan kamu memilih.
          </DialogDescription>
        </DialogHeader>
        <Picker {...picker} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
