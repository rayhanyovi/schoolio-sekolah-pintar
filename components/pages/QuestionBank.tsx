"use client";

import { useEffect, useMemo, useState } from "react";
import { List, Row, RowMenu } from "@/components/dash/List";
import { SubjectMark } from "@/components/dash/marks";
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
import { Search, Plus, Package } from "lucide-react";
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
import { inPickedOrder } from "@/components/questions/QuestionPicker";
import { PackageFormDialog } from "@/components/questions/PackageFormDialog";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { getErrorMessage } from "@/lib/utils";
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

  // Selected items
  const [selectedQuestion, setSelectedQuestion] =
    useState<QuestionSummary | null>(null);
  const [selectedPackage, setSelectedPackage] =
    useState<QuestionPackageSummary | null>(null);

  const loadData = async () => {
    try {
      const [questionData, packageData, subjectData] = await Promise.all([
        listQuestions(),
        listQuestionPackages(),
        listSubjects(),
      ]);
      setQuestions(questionData);
      setPackages(packageData);
      setSubjects(subjectData);
    } catch (error) {
      toast.error(getErrorMessage(error, "Bank Soal belum bisa dimuat"));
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
    inPickedOrder(questions, pkg.questionIds);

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

  // Handlers
  const handleSaveQuestion = async (questionData: Partial<QuestionSummary>) => {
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
      toast.success("Soal diperbarui");
    } else {
      await createQuestion(payload);
      toast.success("Soal ditambahkan");
    }
    await loadData();
  };

  const handleSavePackage = async (
    packageData: Partial<QuestionPackageSummary>,
  ) => {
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
      toast.success("Paket soal diperbarui");
    } else {
      await createQuestionPackage(payload);
      toast.success("Paket soal dibuat");
    }
    await loadData();
  };

  const handleDelete = async (type: "question" | "package", id: string) => {
    try {
      if (type === "question") await deleteQuestion(id);
      else await deleteQuestionPackage(id);
      toast.success(type === "question" ? "Soal dihapus" : "Paket soal dihapus");
      await loadData();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Belum bisa dihapus",
      );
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
      toast.success("Soal diduplikat");
    } catch (error) {
      toast.error(getErrorMessage(error, "Soal belum terduplikat"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Bank soal"
        facts={[`${questions.length} soal`, `${packages.length} paket`]}
        isLoading={isLoading}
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
            Buat paket
          </Button>
          <Button
            onClick={() => {
              setSelectedQuestion(null);
              setQuestionFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Buat soal
          </Button>
        </div>
      </PageHead>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "questions" | "packages")}
      >
        <div className="space-y-4">
          <TabsList>
            <TabsTrigger value="questions">Semua soal</TabsTrigger>
            <TabsTrigger value="packages">Paket soal</TabsTrigger>
          </TabsList>

          {/* Filters */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_190px_170px_170px]">
            <div className="relative col-span-full lg:col-span-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Cari soal atau paket soal"
                placeholder={activeTab === "questions" ? "Cari soal" : "Cari paket soal"}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger
                aria-label="Filter mata pelajaran"
              >
                <SelectValue placeholder="Mapel" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua mapel</SelectItem>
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
                    aria-label="Filter tipe soal"
                  >
                    <SelectValue placeholder="Tipe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua tipe</SelectItem>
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
                  onDelete={(q) => void handleDelete("question", q.id)}
                />
              ))}
            </List>
          )}

          {!isLoading && filteredQuestions.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              {questions.length
                ? "Tidak ada soal yang cocok."
                : "Belum ada soal."}
            </p>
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
                    before={<SubjectMark name={pkg.subject} />}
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
                              toast.success("Paket soal diduplikat");
                            } catch (error) {
                              toast.error(
                                getErrorMessage(error, "Paket belum terduplikat"),
                              );
                            }
                          },
                        },
                        {
                          label: "Hapus",
                          danger: true,
                          warning: "Soal-soalnya tetap ada di Bank Soal.",
                          onSelect: () => void handleDelete("package", pkg.id),
                        },
                      ]}
                    />
                  </Row>
                );
              })}
            </List>
          )}

          {!isLoading && filteredPackages.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              {packages.length
                ? "Tidak ada paket soal yang cocok."
                : "Belum ada paket soal."}
            </p>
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
    </div>
  );
}
