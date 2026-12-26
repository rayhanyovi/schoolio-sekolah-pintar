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
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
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

/** Juli sampai Desember, atau Januari sampai Juni tahun berikutnya. */
const usualDates = (year: string, semester: Semester) => {
  const first = Number(year.slice(0, 4)) || new Date().getFullYear();
  return semester === "ODD"
    ? { startDate: `${first}-07-01`, endDate: `${first}-12-31` }
    : { startDate: `${first + 1}-01-01`, endDate: `${first + 1}-06-30` };
};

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
      ...usualDates(newest.year, "EVEN"),
    };
  }
  const start = newest ? first + 1 : first;
  return {
    id: null,
    year: `${start}/${start + 1}`,
    semester: "ODD",
    ...usualDates(`${start}`, "ODD"),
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
  const { isSaving, problem, setProblem, save: runSave } = useSave();
  const shownActivating = useFrozen(activating !== null, activating);
  const shownDraft = useFrozen(draft !== null, draft);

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

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const { id, ...payload } = draft;
    void runSave(async () => {
      if (id) await updateAcademicYear(id, payload);
      else await createAcademicYear(payload);
      setDraft(null);
      toast({ title: id ? "Tahun ajaran diperbarui" : "Tahun ajaran ditambahkan" });
      await onChange();
    });
  };

  /** Tanggal yang belum disentuh ikut pindah ke tahun dan semester barunya. */
  const move = (next: Partial<Pick<Draft, "year" | "semester">>) => {
    if (!draft) return;
    const moved = { ...draft, ...next };
    const usual = usualDates(draft.year, draft.semester);
    const isUntouched =
      !draft.id &&
      draft.startDate === usual.startDate &&
      draft.endDate === usual.endDate;
    setDraft(
      isUntouched && /^\d{4}/.test(moved.year)
        ? { ...moved, ...usualDates(moved.year, moved.semester) }
        : moved,
    );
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
              Pakai {shownActivating && nameOf(shownActivating)}?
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
              {shownDraft?.id ? "Ubah tahun ajaran" : "Tambah tahun ajaran"}
            </DialogTitle>
            <DialogDescription>
              Satu baris untuk satu semester.
            </DialogDescription>
          </DialogHeader>
          {shownDraft && (
            <form onSubmit={save} noValidate className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="year-name">Tahun ajaran</Label>
                  <Input
                    id="year-name"
                    value={shownDraft.year}
                    placeholder="2026/2027"
                    onChange={(event) =>
                      move({ year: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year-semester">Semester</Label>
                  <Select
                    value={shownDraft.semester}
                    onValueChange={(value) =>
                      move({ semester: value as Semester })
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
                    value={shownDraft.startDate}
                    onChange={(event) =>
                      setDraft({ ...shownDraft, startDate: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year-end">Selesai</Label>
                  <Input
                    id="year-end"
                    type="date"
                    value={shownDraft.endDate}
                    onChange={(event) =>
                      setDraft({ ...shownDraft, endDate: event.target.value })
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
