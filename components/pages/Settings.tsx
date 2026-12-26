"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { List, Row } from "@/components/dash/List";
import { PersonIcon } from "@/components/dash/icons";
import { PageHead } from "@/components/dash/PageHead";
import { AcademicYears } from "@/components/settings/AcademicYears";
import { LessonHours } from "@/components/settings/LessonHours";
import { SchoolProfileForm } from "@/components/settings/SchoolProfileForm";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRoleContext } from "@/hooks/useRoleContext";
import { listAcademicYears } from "@/lib/handlers/academic-years";
import { getOnboardingStatus } from "@/lib/handlers/auth";
import { getScheduleTemplates, getSchoolProfile } from "@/lib/handlers/settings";
import type {
  AcademicYearSummary,
  OnboardingReminder,
  ScheduleTemplateSummary,
  SchoolProfileSummary,
} from "@/lib/schemas";

type Loaded = {
  school: SchoolProfileSummary;
  years: AcademicYearSummary[];
  hours: ScheduleTemplateSummary[];
};

export default function Settings() {
  const { role } = useRoleContext();
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const [data, setData] = useState<Loaded | null>(null);
  const [reminders, setReminders] = useState<OnboardingReminder[]>([]);
  const [hasFailed, setHasFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [school, years, hours] = await Promise.all([
        getSchoolProfile(),
        listAcademicYears(),
        getScheduleTemplates(),
      ]);
      setData({ school, years, hours });
      setHasFailed(false);
    } catch {
      setHasFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads on open
    void load();
    getOnboardingStatus()
      .then((status) => setReminders(status.reminders))
      .catch(() => undefined);
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <PageHead title="Pengaturan" facts={["Halaman ini untuk admin sekolah"]} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Pengaturan"
        facts={data ? [data.school.name] : []}
        isLoading={!data && !hasFailed}
      />

      {hasFailed && !data && (
        <div className="space-y-3">
          <p>Pengaturan belum bisa dimuat.</p>
          <Button variant="outline" onClick={() => void load()}>
            Coba lagi
          </Button>
        </div>
      )}

      {reminders.length > 0 && (
        <List>
          {reminders.map((item) => (
            <Row
              key={item.id}
              before={
                <span className="mark" data-hue="sun" aria-hidden="true">
                  <PersonIcon />
                </span>
              }
              title={item.title}
              onOpen={
                item.href === "/dashboard/settings"
                  ? undefined
                  : () => router.push(item.href)
              }
              detail={["Belum dilengkapi"]}
              text={item.description}
            />
          ))}
        </List>
      )}

      {data && (
        <Tabs defaultValue="school" className="space-y-6">
          <TabsList>
            <TabsTrigger value="school">Sekolah</TabsTrigger>
            <TabsTrigger value="years">Tahun ajaran</TabsTrigger>
            <TabsTrigger value="hours">Jam pelajaran</TabsTrigger>
          </TabsList>
          <TabsContent value="school">
            <SchoolProfileForm school={data.school} />
          </TabsContent>
          <TabsContent value="years">
            <AcademicYears years={data.years} onChange={load} />
          </TabsContent>
          <TabsContent value="hours">
            <LessonHours hours={data.hours} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
