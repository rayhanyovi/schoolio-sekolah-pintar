"use client";

import { useState } from "react";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { List, Row, RowMenu } from "@/components/dash/List";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { SEMESTERS, type Semester } from "@/lib/constants";
import {
  activateAcademicYear,
  createAcademicYear,
  deleteAcademicYear,
  updateAcademicYear,
} from "@/lib/handlers/academic-years";
import type { AcademicYearSummary } from "@/lib/schemas";

type Draft = {
  id: string | null;
  year: string;
  semester: Semester;
  startDate: string;
  endDate: string;
};

const nameOf = (item: { year: string; semester: string }) =>
  `${item.year} semester ${SEMESTERS[item.semester as Semester]?.toLowerCase() ?? item.semester}`;

/** The semester after the newest one, so adding is mostly pressing save. */
const following = (years: AcademicYearSummary[]): Draft => {
  const newest = [...years].sort(
    (a, b) => b.startDate.getTime() - a.startDate.getTime(),
  )[0];
  const first = Number(newest?.year.slice(0, 4)) || new Date().getFullYear();
  if (newest?.semester === "ODD") {
    return {
      id: null,
      year: newest.year,
      semester: "EVEN",
      startDate: `${first + 1}-01-01`,
      endDate: `${first + 1}-06-30`,
    };
  }
  const start = newest ? first + 1 : first;
  return {
    id: null,
    year: `${start}/${start + 1}`,
    semester: "ODD",
    startDate: `${start}-07-01`,
    endDate: `${start}-12-31`,
  };
};

export function AcademicYears({
  years,
  onChange,
}: {
  years: AcademicYearSummary[];
  onChange: () => Promise<void>;
}) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [activating, setActivating] = useState<AcademicYearSummary | null>(null);
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const change = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      toast({ title: done });
      await onChange();
    } catch (error) {
      toast({
        title: "Belum berhasil",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    }
  };

  const open = (next: Draft) => {
    setProblem("");
    setDraft(next);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const { id, ...payload } = draft;
    setProblem("");
    setIsSaving(true);
    try {
      if (id) await updateAcademicYear(id, payload);
      else await createAcademicYear(payload);
      setDraft(null);
      toast({ title: id ? "Tahun ajaran diperbarui" : "Tahun ajaran ditambahkan" });
      await onChange();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Belum tersimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Button onClick={() => open(following(years))}>Tambah tahun ajaran</Button>
      <List>
        {years.map((item) => (
          <Row
            key={item.id}
            title={nameOf(item)}
            detail={[
              `${format(item.startDate, "d MMMM yyyy", { locale: indonesian })} sampai ${format(item.endDate, "d MMMM yyyy", { locale: indonesian })}`,
            ]}
          >
            {item.isActive && <b>Sedang dipakai</b>}
            <RowMenu
              about={nameOf(item)}
              actions={[
                !item.isActive && {
                  label: "Pakai sekarang",
                  onSelect: () => setActivating(item),
                },
                {
                  label: "Ubah",
                  onSelect: () =>
                    open({
                      id: item.id,
                      year: item.year,
                      semester: item.semester as Semester,
                      startDate: format(item.startDate, "yyyy-MM-dd"),
                      endDate: format(item.endDate, "yyyy-MM-dd"),
                    }),
                },
                !item.isActive && {
                  label: "Hapus",
                  danger: true,
                  onSelect: () =>
                    void change(
                      () => deleteAcademicYear(item.id),
                      "Tahun ajaran dihapus",
                    ),
                },
              ]}
            />
          </Row>
        ))}
        {years.length === 0 && (
          <p className="none">Belum ada tahun ajaran.</p>
        )}
      </List>

      <Dialog
        open={activating !== null}
        onOpenChange={(next) => !next && setActivating(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Pakai {activating && nameOf(activating)}?
            </DialogTitle>
            <DialogDescription>
              Nilai dan rapor baru dihitung untuk semester ini. Yang lama tetap
              tersimpan, dan kamu bisa kembali kapan saja.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button variant="outline" onClick={() => setActivating(null)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                const next = activating;
                setActivating(null);
                if (next) {
                  void change(
                    () => activateAcademicYear(next.id),
                    `${nameOf(next)} sekarang dipakai`,
                  );
                }
              }}
            >
              Pakai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={draft !== null} onOpenChange={(next) => !next && setDraft(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {draft?.id ? "Ubah tahun ajaran" : "Tambah tahun ajaran"}
            </DialogTitle>
            <DialogDescription>
              Satu baris untuk satu semester.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={save} noValidate className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="year-name">Tahun ajaran</Label>
                  <Input
                    id="year-name"
                    value={draft.year}
                    placeholder="2026/2027"
                    onChange={(event) =>
                      setDraft({ ...draft, year: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year-semester">Semester</Label>
                  <Select
                    value={draft.semester}
                    onValueChange={(value) =>
                      setDraft({ ...draft, semester: value as Semester })
                    }
                  >
                    <SelectTrigger id="year-semester">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(SEMESTERS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year-start">Mulai</Label>
                  <Input
                    id="year-start"
                    type="date"
                    value={draft.startDate}
                    onChange={(event) =>
                      setDraft({ ...draft, startDate: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year-end">Selesai</Label>
                  <Input
                    id="year-end"
                    type="date"
                    value={draft.endDate}
                    onChange={(event) =>
                      setDraft({ ...draft, endDate: event.target.value })
                    }
                  />
                </div>
              </div>
              <p role="alert" className="text-destructive empty:hidden">
                {problem}
              </p>
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDraft(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSaving}>
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
