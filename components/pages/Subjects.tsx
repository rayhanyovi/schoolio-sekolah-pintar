'use client';

import { useEffect, useState } from "react";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search } from "lucide-react";
import { SubjectCard } from "@/components/subjects/SubjectCard";
import { SubjectFormDialog } from "@/components/subjects/SubjectFormDialog";
import { AssignTeacherDialog } from "@/components/subjects/AssignTeacherDialog";
import { ContentCardsSkeleton } from "@/components/dashboard/PageSkeletons";
import {
  createSubject,
  deleteSubject,
  listSubjects,
  setSubjectTeachers,
  updateSubject,
} from "@/lib/handlers/subjects";
import { listMajors } from "@/lib/handlers/majors";
import { listTeachers } from "@/lib/handlers/users";
import {
  MajorSummary,
  SubjectFormValues,
  SubjectSummary,
  TeacherOption,
} from "@/lib/schemas";
import { ROLES, SUBJECT_CATEGORIES } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";

export default function Subjects() {
  const { role } = useRoleContext();
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [majors, setMajors] = useState<MajorSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<SubjectSummary | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadData = async () => {
      try {
        setIsLoading(true);
        const majorPromise =
          role === ROLES.ADMIN || role === ROLES.TEACHER
            ? listMajors()
            : Promise.resolve([]);
        const [subjectData, teacherData, majorData] = await Promise.all([
          listSubjects(),
          listTeachers(),
          majorPromise,
        ]);
        if (!isActive) return;
        setSubjects(subjectData);
        setTeachers(
          teacherData.map((teacher) => ({ id: teacher.id, name: teacher.name }))
        );
        setMajors(majorData);
      } catch (error) {
        if (!isActive) return;
        toast({
          title: "Gagal memuat data",
          description: error instanceof Error ? error.message : "Terjadi kesalahan",
        });
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      isActive = false;
    };
  }, [role, toast]);

  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || s.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalTeachers = new Set(subjects.flatMap(s => s.teachers.map(t => t.id))).size;

  const handleSubmit = async (data: SubjectFormValues) => {
    const payload = {
      name: data.name,
      code: data.code,
      category: data.category,
      description: data.description,
      color: data.color,
      hoursPerWeek: data.hoursPerWeek,
      appliesToAllMajors: data.appliesToAllMajors,
      majorIds: data.appliesToAllMajors ? [] : data.majorIds,
    };

    try {
      if (selectedSubject) {
        const updated = await updateSubject(selectedSubject.id, payload);
        setSubjects((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
        toast({ title: "Berhasil", description: "Mata pelajaran berhasil diperbarui" });
      } else {
        const created = await createSubject(payload);
        setSubjects((prev) => [...prev, created]);
        toast({ title: "Berhasil", description: "Mata pelajaran baru berhasil ditambahkan" });
      }
      setSelectedSubject(null);
    } catch (error) {
      toast({
        title: "Gagal menyimpan mata pelajaran",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSubject(id);
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      toast({ title: "Berhasil", description: "Mata pelajaran berhasil dihapus" });
    } catch (error) {
      toast({
        title: "Gagal menghapus mata pelajaran",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleEdit = (subject: SubjectSummary) => {
    setSelectedSubject(subject);
    setFormDialogOpen(true);
  };

  const handleAssignTeachers = async (teacherIds: string[]) => {
    if (selectedSubject) {
      try {
        await setSubjectTeachers(selectedSubject.id, teacherIds);
        const assignedTeachers = teachers.filter((teacher) =>
          teacherIds.includes(teacher.id)
        );
        setSubjects((prev) =>
          prev.map((s) =>
            s.id === selectedSubject.id ? { ...s, teachers: assignedTeachers } : s
          )
        );
        toast({ title: "Berhasil", description: "Guru berhasil di-assign" });
      } catch (error) {
        toast({
          title: "Gagal assign guru",
          description: error instanceof Error ? error.message : "Terjadi kesalahan",
        });
      }
    }
    setSelectedSubject(null);
  };

  const isAdmin = role === "ADMIN";

  return (
    <div className="space-y-6">
      <PageHead title="Mata pelajaran" facts={[`${subjects.length} mata pelajaran`, `${totalTeachers} guru pengampu`]} isLoading={isLoading}>

        {isAdmin && (
          <Button onClick={() => { setSelectedSubject(null); setFormDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Tambah Mata Pelajaran
          </Button>
        )}
      </PageHead>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          aria-label="Cari mata pelajaran"
          autoComplete="off"
          name="subjects-search"
          placeholder="Cari mata pelajaran…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Tabs by Category */}
      <Tabs defaultValue="all" onValueChange={setSelectedCategory}>
        <TabsList>
          <TabsTrigger value="all">Semua</TabsTrigger>
          {Object.entries(SUBJECT_CATEGORIES).map(([key, label]) => (
            <TabsTrigger key={key} value={key}>{label}</TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={selectedCategory} className="mt-6">
          {isLoading ? (
            <ContentCardsSkeleton />
          ) : (
            <>
              <List>
                {filteredSubjects.map((subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))}
              </List>
              {filteredSubjects.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  Tidak ada mata pelajaran ditemukan
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <SubjectFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        subject={selectedSubject}
        majors={majors}
        onSubmit={handleSubmit}
      />
      <AssignTeacherDialog
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
        currentTeacherIds={selectedSubject?.teachers.map(t => t.id) || []}
        teachers={teachers}
        onSubmit={handleAssignTeachers}
      />
    </div>
  );
}
