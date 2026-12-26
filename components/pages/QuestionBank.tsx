"use client";

import { useEffect, useMemo, useState } from "react";
import { List, Row, RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Search, Plus, Package, Library } from "lucide-react";
import {
  ASSIGNMENT_TYPES,
  AssignmentType,
  DIFFICULTY_LEVELS,
  DifficultyLevel,
} from "@/lib/constants";
import {
  createQuestion,
  createQuestionPackage,
  deleteQuestion,
  deleteQuestionPackage,
  listQuestionPackages,
  listQuestions,
  updateQuestion,
  updateQuestionPackage,
} from "@/lib/handlers/questions";
import { listSubjects } from "@/lib/handlers/subjects";
import {
  QuestionPackageSummary,
  QuestionSummary,
  SubjectSummary,
} from "@/lib/schemas";
import { QuestionCard } from "@/components/questions/QuestionCard";
import { QuestionFormDialog } from "@/components/questions/QuestionFormDialog";
import { PackageFormDialog } from "@/components/questions/PackageFormDialog";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { toast } from "sonner";

export default function QuestionBank() {
  const [activeTab, setActiveTab] = useState<"questions" | "packages">(
    "questions",
  );
  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [packages, setPackages] = useState<QuestionPackageSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");

  // Dialogs
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [packageFormOpen, setPackageFormOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Selected items
  const [selectedQuestion, setSelectedQuestion] =
    useState<QuestionSummary | null>(null);
  const [selectedPackage, setSelectedPackage] =
    useState<QuestionPackageSummary | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{
    type: "question" | "package";
    id: string;
  } | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [questionData, packageData, subjectData] = await Promise.all([
        listQuestions(),
        listQuestionPackages(),
        listSubjects(),
      ]);
      setQuestions(questionData);
      setPackages(packageData);
      setSubjects(subjectData);
    } catch {
      toast.error("Gagal memuat bank soal");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const subjectOptions = useMemo(() => {
    if (subjects.length) return subjects.map((subject) => subject.name);
    const fromQuestions = questions.map((q) => q.subject).filter(Boolean);
    const fromPackages = packages.map((pkg) => pkg.subject).filter(Boolean);
    return Array.from(new Set([...fromQuestions, ...fromPackages]));
  }, [subjects, questions, packages]);

  const getPackageQuestions = (pkg: QuestionPackageSummary) =>
    questions.filter((q) => pkg.questionIds.includes(q.id));

  // Filtered data
  const filteredQuestions = questions.filter((q) => {
    const matchesSearch =
      q.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.topic.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject =
      subjectFilter === "all" || q.subject === subjectFilter;
    const matchesType = typeFilter === "all" || q.type === typeFilter;
    const matchesDifficulty =
      difficultyFilter === "all" || q.difficulty === difficultyFilter;
    return matchesSearch && matchesSubject && matchesType && matchesDifficulty;
  });

  const filteredPackages = packages.filter((pkg) => {
    const matchesSearch =
      pkg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pkg.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject =
      subjectFilter === "all" || pkg.subject === subjectFilter;
    return matchesSearch && matchesSubject;
  });

  // Stats
  const stats = {
    totalQuestions: questions.length,
    mcqCount: questions.filter((q) => q.type === "MCQ").length,
    essayCount: questions.filter((q) => q.type === "ESSAY").length,
    fileCount: questions.filter((q) => q.type === "FILE").length,
    totalPackages: packages.length,
  };

  // Handlers
  const handleSaveQuestion = async (questionData: Partial<QuestionSummary>) => {
    try {
      const subjectId = questionData.subject
        ? subjects.find((subject) => subject.name === questionData.subject)?.id
        : undefined;
      const payload = {
        type: questionData.type,
        subjectId,
        subject: subjectId ? undefined : questionData.subject,
        topic: questionData.topic,
        difficulty: questionData.difficulty,
        text: questionData.text,
        options: questionData.options ?? [],
        correctAnswers: questionData.correctAnswers ?? [],
        rubric: questionData.rubric ?? undefined,
        allowedFormats: questionData.allowedFormats ?? [],
        points: questionData.points ?? 0,
      };
      if (selectedQuestion) {
        await updateQuestion(selectedQuestion.id, payload);
        toast.success("Soal berhasil diperbarui");
      } else {
        await createQuestion(payload);
        toast.success("Soal baru berhasil ditambahkan");
      }
      setSelectedQuestion(null);
      await loadData();
    } catch {
      toast.error("Gagal menyimpan soal");
    }
  };

  const handleSavePackage = async (
    packageData: Partial<QuestionPackageSummary>,
  ) => {
    try {
      const subjectId = packageData.subject
        ? subjects.find((subject) => subject.name === packageData.subject)?.id
        : undefined;
      const payload = {
        name: packageData.name,
        description: packageData.description,
        subjectId,
        subject: subjectId ? undefined : packageData.subject,
        questionIds: packageData.questionIds ?? [],
      };
      if (selectedPackage) {
        await updateQuestionPackage(selectedPackage.id, payload);
        toast.success("Paket soal berhasil diperbarui");
      } else {
        await createQuestionPackage(payload);
        toast.success("Paket soal baru berhasil dibuat");
      }
      setSelectedPackage(null);
      await loadData();
    } catch {
      toast.error("Gagal menyimpan paket soal");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!itemToDelete) return;
    try {
      if (itemToDelete.type === "question") {
        await deleteQuestion(itemToDelete.id);
        toast.success("Soal berhasil dihapus");
      } else {
        await deleteQuestionPackage(itemToDelete.id);
        toast.success("Paket soal berhasil dihapus");
      }
      await loadData();
    } catch {
      toast.error("Gagal menghapus data");
    } finally {
      setItemToDelete(null);
      setDeleteDialogOpen(false);
    }
  };

  const handleDuplicateQuestion = async (question: QuestionSummary) => {
    try {
      const subjectId = subjects.find(
        (subject) => subject.name === question.subject,
      )?.id;
      await createQuestion({
        type: question.type,
        subjectId,
        subject: subjectId ? undefined : question.subject,
        topic: question.topic,
        difficulty: question.difficulty,
        text: `${question.text} (Salinan)`,
        options: question.options ?? [],
        correctAnswers: question.correctAnswers ?? [],
        rubric: question.rubric ?? undefined,
        allowedFormats: question.allowedFormats ?? [],
        points: question.points ?? 0,
      });
      await loadData();
      toast.success("Soal berhasil diduplikasi");
    } catch {
      toast.error("Gagal menduplikasi soal");
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Bank soal"
        facts={[`${stats.totalQuestions} soal`, `${stats.totalPackages} paket`]}
      >
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setSelectedPackage(null);
              setPackageFormOpen(true);
            }}
          >
            <Package className="h-4 w-4 mr-2" />
            Buat Paket
          </Button>
          <Button
            onClick={() => {
              setSelectedQuestion(null);
              setQuestionFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Buat Soal
          </Button>
        </div>
      </PageHead>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "questions" | "packages")}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="questions">Semua Soal</TabsTrigger>
            <TabsTrigger value="packages">Paket Soal</TabsTrigger>
          </TabsList>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Cari soal atau paket soal"
                placeholder="Cari…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger
                className="w-[172px]"
                aria-label="Filter mata pelajaran"
              >
                <SelectValue placeholder="Mapel" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Mapel</SelectItem>
                {subjectOptions.map((subject, index) => (
                  <SelectItem key={index} value={subject}>
                    {subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {activeTab === "questions" && (
              <>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger
                    className="w-[150px]"
                    aria-label="Filter tipe soal"
                  >
                    <SelectValue placeholder="Tipe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Tipe</SelectItem>
                    {(Object.keys(ASSIGNMENT_TYPES) as AssignmentType[]).map(
                      (type) => (
                        <SelectItem key={type} value={type}>
                          {ASSIGNMENT_TYPES[type]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
                <Select
                  value={difficultyFilter}
                  onValueChange={setDifficultyFilter}
                >
                  <SelectTrigger
                    className="w-[172px]"
                    aria-label="Filter tingkat kesulitan"
                  >
                    <SelectValue placeholder="Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua tingkat</SelectItem>
                    {(Object.keys(DIFFICULTY_LEVELS) as DifficultyLevel[]).map(
                      (level) => (
                        <SelectItem key={level} value={level}>
                          {DIFFICULTY_LEVELS[level]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </>
            )}
          </div>
        </div>

        {/* Questions Tab */}
        <TabsContent value="questions" className="mt-4">
          {isLoading ? (
            <div
              className="text-center py-16 text-muted-foreground"
              aria-live="polite"
            >
              Memuat soal…
            </div>
          ) : (
            <List>
              {filteredQuestions.map((question) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  onEdit={(q) => {
                    setSelectedQuestion(q);
                    setQuestionFormOpen(true);
                  }}
                  onDuplicate={handleDuplicateQuestion}
                  onDelete={(q) => {
                    setItemToDelete({ type: "question", id: q.id });
                    setDeleteDialogOpen(true);
                  }}
                />
              ))}
            </List>
          )}

          {!isLoading && filteredQuestions.length === 0 && (
            <div className="text-center py-16">
              <Library className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                Tidak ada soal ditemukan
              </h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery
                  ? "Coba ubah kata kunci pencarian atau filter"
                  : "Mulai dengan membuat soal pertama"}
              </p>
              <Button
                onClick={() => {
                  setSelectedQuestion(null);
                  setQuestionFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Buat Soal Baru
              </Button>
            </div>
          )}
        </TabsContent>

        {/* Packages Tab */}
        <TabsContent value="packages" className="mt-4">
          {isLoading ? (
            <div
              className="text-center py-16 text-muted-foreground"
              aria-live="polite"
            >
              Memuat paket soal…
            </div>
          ) : (
            <List>
              {filteredPackages.map((pkg) => {
                const pkgQuestions = getPackageQuestions(pkg);
                const totalPoints = pkgQuestions.reduce(
                  (sum, q) => sum + q.points,
                  0,
                );
                const types = new Set(pkgQuestions.map((q) => q.type));

                return (
                  <Row
                    key={pkg.id}
                    title={pkg.name}
                    detail={[
                      pkg.subject,
                      Array.from(types)
                        .map(
                          (type) =>
                            ASSIGNMENT_TYPES[type as AssignmentType] ?? type,
                        )
                        .join(" dan "),
                      `dibuat ${format(pkg.createdAt, "d MMMM yyyy", { locale: id })}`,
                    ]}
                    text={pkg.description}
                  >
                    <span className="count">
                      <b>{pkgQuestions.length} soal</b>
                      {totalPoints} poin
                    </span>
                    <RowMenu
                      about={pkg.name}
                      actions={[
                        {
                          label: "Ubah",
                          onSelect: () => {
                            setSelectedPackage(pkg);
                            setPackageFormOpen(true);
                          },
                        },
                        {
                          label: "Duplikat",
                          onSelect: async () => {
                            try {
                              const subjectId = subjects.find(
                                (subject) => subject.name === pkg.subject,
                              )?.id;
                              await createQuestionPackage({
                                name: `${pkg.name} (Salinan)`,
                                description: pkg.description,
                                subjectId,
                                subject: subjectId ? undefined : pkg.subject,
                                questionIds: pkg.questionIds,
                              });
                              await loadData();
                              toast.success("Paket soal berhasil diduplikasi");
                            } catch {
                              toast.error("Gagal menduplikasi paket");
                            }
                          },
                        },
                        {
                          label: "Hapus",
                          danger: true,
                          onSelect: () => {
                            setItemToDelete({
                              type: "package",
                              id: pkg.id,
                            });
                            setDeleteDialogOpen(true);
                          },
                        },
                      ]}
                    />
                  </Row>
                );
              })}
            </List>
          )}

          {!isLoading && filteredPackages.length === 0 && (
            <div className="text-center py-16">
              <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                Tidak ada paket soal
              </h3>
              <p className="text-muted-foreground mb-4">
                Buat paket soal untuk mengelompokkan soal
              </p>
              <Button
                onClick={() => {
                  setSelectedPackage(null);
                  setPackageFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Buat Paket Baru
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <QuestionFormDialog
        open={questionFormOpen}
        onOpenChange={setQuestionFormOpen}
        question={selectedQuestion}
        onSave={handleSaveQuestion}
        subjects={subjects}
      />

      <PackageFormDialog
        open={packageFormOpen}
        onOpenChange={setPackageFormOpen}
        package_={selectedPackage}
        onSave={handleSavePackage}
        availableQuestions={questions}
        subjects={subjects}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Hapus</AlertDialogTitle>
            <AlertDialogDescription>
              Yakin ingin menghapus{" "}
              {itemToDelete?.type === "question" ? "soal" : "paket soal"} ini?
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
