"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { List, Row } from "@/components/dash/List";
import { ClassMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { ReportCard } from "@/components/grades/ReportCard";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import { listAcademicYears } from "@/lib/handlers/academic-years";
import {
  listOwnReportCards,
  listReportCardClasses,
} from "@/lib/handlers/grades";
import { getErrorMessage } from "@/lib/utils";

export default function ReportCards() {
  const { role } = useRoleContext();
  return role === ROLES.ADMIN || role === ROLES.TEACHER ? (
    <ClassReports isAdmin={role === ROLES.ADMIN} />
  ) : (
    <OwnReports isParent={role === ROLES.PARENT} />
  );
}

function ClassReports({ isAdmin }: { isAdmin: boolean }) {
  const { userId } = useRoleContext();
  const [pickedYear, setPickedYear] = useState("");
  const yearsQuery = useQuery({
    queryKey: ["academic-years"],
    queryFn: () => listAcademicYears(),
    staleTime: 0,
  });
  const years = yearsQuery.data ?? [];
  const yearId = (
    years.find((year) => year.id === pickedYear) ??
    years.find((year) => year.isActive) ??
    years[0]
  )?.id;
  const classesQuery = useQuery({
    queryKey: ["report-card-classes", userId, yearId],
    queryFn: () => listReportCardClasses(yearId),
    enabled: Boolean(yearId),
    staleTime: 0,
  });
  const classes =
    classesQuery.data ??
    (yearsQuery.isSuccess && !years.length ? [] : undefined);
  const error = yearsQuery.error ?? classesQuery.error;
  const problem = error && getErrorMessage(error, "Rapor belum bisa dimuat.");
  const done = classes?.filter((item) => item.publishedAt).length ?? 0;

  return (
    <div className="space-y-6">
      <PageHead
        title="Rapor"
        facts={
          classes?.length
            ? [`${done} dari ${classes.length} kelas sudah terbit`]
            : []
        }
        isLoading={!classes && !problem}
      >
        <Select value={yearId ?? ""} onValueChange={setPickedYear}>
          <SelectTrigger className="w-[230px]" aria-label="Semester">
            <SelectValue placeholder="Pilih semester" />
          </SelectTrigger>
          <SelectContent>
            {years.map((year) => (
              <SelectItem key={year.id} value={year.id}>
                {year.semester === "ODD" ? "Ganjil" : "Genap"} {year.year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHead>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {classes && !problem && (
        <List>
          {classes.length === 0 && (
            <p className="none">
              {isAdmin
                ? "Belum ada kelas di semester ini."
                : "Kamu bukan wali kelas di semester ini."}
            </p>
          )}
          {classes.map((item) => (
            <Row
              key={item.classId}
              before={<ClassMark name={item.className} />}
              title={item.className}
              detail={[
                item.homeroomTeacher
                  ? `Wali kelas ${item.homeroomTeacher}`
                  : "Belum ada wali kelas",
              ]}
            >
              <span className="count">
                {item.publishedAt
                  ? `Terbit ${format(item.publishedAt, "d MMMM yyyy", { locale: indonesian })}`
                  : "Belum terbit"}
              </span>
              <Button asChild variant="outline" size="sm">
                <Link
                  href={`/dashboard/report-cards/${item.classId}`}
                  aria-label={`Buka rapor ${item.className}`}
                >
                  Buka
                </Link>
              </Button>
            </Row>
          ))}
        </List>
      )}
    </div>
  );
}

function OwnReports({ isParent }: { isParent: boolean }) {
  const viewed = useViewedStudent();
  const { studentId, hasNoChildren } = viewed;
  const [chosen, setChosen] = useState("");
  const reportsQuery = useQuery({
    queryKey: ["own-report-cards", studentId],
    queryFn: () => listOwnReportCards(studentId),
    enabled: Boolean(studentId),
    staleTime: 0,
  });
  const reports = reportsQuery.data;
  const error = viewed.error ?? reportsQuery.error;
  const problem = error && getErrorMessage(error, "Rapor belum bisa dimuat.");
  const shown = reports?.find((item) => item.id === chosen) ?? reports?.[0];

  return (
    <div className="space-y-6">
      <PageHead
        title="Rapor"
        facts={hasNoChildren ? [NO_CHILDREN] : []}
        isLoading={!reports && !problem && !hasNoChildren}
      >
        <ChildPicker {...viewed} />
        {shown && (
          <>
            {reports!.length > 1 && (
              <Select value={shown.id} onValueChange={setChosen}>
                <SelectTrigger
                  className="w-full sm:w-[280px]"
                  aria-label="Pilih rapor"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {reports!.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.semester}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button variant="outline" onClick={() => window.print()}>
              Cetak
            </Button>
          </>
        )}
      </PageHead>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {reports?.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          {isParent
            ? "Belum ada rapor yang terbit. Kamu dapat kabar begitu rapor anakmu terbit."
            : "Belum ada rapor yang terbit. Kamu dapat kabar begitu rapormu terbit."}
        </p>
      )}
      {shown && <ReportCard {...shown} />}
    </div>
  );
}
