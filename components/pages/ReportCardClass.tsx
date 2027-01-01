"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { List, Row } from "@/components/dash/List";
import { PersonMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { ReportCard, score } from "@/components/grades/ReportCard";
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
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import { getClassReportCards, publishReportCards } from "@/lib/handlers/grades";
import { getErrorMessage } from "@/lib/utils";

export default function ReportCardClass() {
  const { classId } = useParams<{ classId: string }>();
  const { role } = useRoleContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const reportQuery = useQuery({
    queryKey: ["class-report-cards", classId],
    queryFn: () => getClassReportCards(classId),
    staleTime: 0,
  });
  const report = reportQuery.data;
  const problem =
    reportQuery.error &&
    getErrorMessage(reportQuery.error, "Rapor belum bisa dimuat.");
  const [openId, setOpenId] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const publish = async () => {
    setIsPublishing(true);
    try {
      await publishReportCards(classId);
      await Promise.all(
        ["class-report-cards", "report-card-classes"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
      toast({
        title: "Rapor diterbitkan",
        description: "Siswa dan orang tua sudah mendapat kabarnya.",
      });
    } catch (error) {
      toast({
        title: "Rapor belum terbit",
        description: getErrorMessage(error, "Coba lagi sebentar."),
        variant: "destructive",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  if (!report) {
    return (
      <div className="space-y-6">
        <PageHead title="Rapor" isLoading={!problem} />
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
      </div>
    );
  }

  const open = report.cards.find((card) => card.studentId === openId);
  const canPublish =
    role === ROLES.ADMIN && !open && (!report.publishedAt || report.isOutdated);

  return (
    <div className="space-y-6">
      {open ? (
        <button
          type="button"
          className="back-link"
          onClick={() => setOpenId(null)}
        >
          Kembali ke {report.className}
        </button>
      ) : (
        <Link className="back-link" href="/dashboard/report-cards">
          Semua kelas
        </Link>
      )}
      <PageHead
        title={`Rapor ${report.className}`}
        facts={[
          report.semester,
          report.publishedAt
            ? `terbit ${format(report.publishedAt, "d MMMM yyyy", { locale: indonesian })}`
            : "belum terbit",
        ].filter(Boolean)}
      >
        {report.cards.length > 0 && (
          <Button variant="outline" onClick={() => window.print()}>
            {open ? "Cetak" : "Cetak semua"}
          </Button>
        )}
        {canPublish && (
          <Button disabled={isPublishing} onClick={() => setIsAsking(true)}>
            {report.publishedAt ? "Perbarui rapor" : "Terbitkan"}
          </Button>
        )}
      </PageHead>

      {open ? (
        <ReportCard {...report} card={open} />
      ) : (
        <>
          {report.isOutdated && (
            <p>Ada nilai yang berubah sejak rapor ini terbit.</p>
          )}
          {!report.publishedAt && (
            <p>
              Ini hitungan sementara dari nilai yang sudah masuk. Siswa dan
              orang tua belum bisa melihatnya.
            </p>
          )}
          <List>
            {report.cards.length === 0 && (
              <p className="none">Belum ada siswa di kelas ini.</p>
            )}
            {report.cards.map((card) => (
              <Row
                key={card.studentId}
                before={<PersonMark name={card.studentName} />}
                title={card.studentName}
                onOpen={() => setOpenId(card.studentId)}
                detail={[
                  card.subjects.length
                    ? `${card.subjects.length} mata pelajaran`
                    : "Belum ada nilai",
                ]}
              >
                {card.subjects.length > 0 && (
                  <b className="score">{score(card.overallAverage)}</b>
                )}
              </Row>
            ))}
          </List>
          <div className="print-only">
            {report.cards.map((card) => (
              <ReportCard key={card.studentId} {...report} card={card} />
            ))}
          </div>
        </>
      )}

      <AlertDialog open={isAsking} onOpenChange={setIsAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {report.publishedAt ? "Perbarui" : "Terbitkan"} rapor{" "}
              {report.className}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {report.ungraded > 0 &&
                `Masih ada ${report.ungraded} jawaban yang belum dinilai dan tidak ikut dihitung. `}
              Siswa dan orang tua langsung bisa melihatnya dan mendapat kabar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={publish}>
              {report.publishedAt ? "Perbarui" : "Terbitkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
