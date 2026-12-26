"use client";

import { useEffect, useState } from "react";
import {
  MailIcon,
  PresentIcon,
  StarIcon,
  TaskIcon,
} from "@/components/dash/icons";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/handlers/settings";

const CHOICES = [
  [
    "assignmentReminders",
    "Tugas",
    "Tugas baru dan batas waktunya.",
    TaskIcon,
    "sky",
  ],
  ["gradePublished", "Nilai", "Saat nilai atau rapor keluar.", StarIcon, "sun"],
  [
    "attendanceAlerts",
    "Absensi",
    "Saat ada yang tidak masuk.",
    PresentIcon,
    "green",
  ],
  [
    "emailNotifications",
    "Kirim juga ke email",
    "Selain muncul di lonceng.",
    MailIcon,
    "pink",
  ],
] as const;

type Preferences = Record<(typeof CHOICES)[number][0], boolean>;

/** Each switch saves by itself, and goes back when that fails. */
export function NotificationSettings() {
  const { toast } = useToast();
  const [chosen, setChosen] = useState<Preferences | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let isActive = true;
    getNotificationPreferences()
      .then((data) => isActive && setChosen(data))
      .catch(() => isActive && setHasFailed(true));
    return () => {
      isActive = false;
    };
  }, []);

  const turn = async (key: keyof Preferences, value: boolean) => {
    setChosen((now) => now && { ...now, [key]: value });
    try {
      await updateNotificationPreferences({ [key]: value });
    } catch {
      setChosen((now) => now && { ...now, [key]: !value });
      toast({
        title: "Belum tersimpan",
        description: "Coba lagi sebentar lagi.",
        variant: "destructive",
      });
    }
  };

  if (hasFailed) {
    return (
      <p className="text-muted-foreground">
        Pilihan notifikasi belum bisa dimuat. Coba buka lagi halamannya.
      </p>
    );
  }
  return (
    <div className="list">
      {CHOICES.map(([key, label, hint, Picture, hue]) => (
        <label key={key} className="list-row cursor-pointer">
          <span className="mark" data-hue={hue} aria-hidden="true">
            <Picture />
          </span>
          <span className="what">
            <strong>{label}</strong>
            <span className="block text-muted-foreground">{hint}</span>
          </span>
          <span className="end">
            <Switch
              checked={chosen?.[key] ?? false}
              disabled={!chosen}
              onCheckedChange={(value) => void turn(key, value)}
            />
          </span>
        </label>
      ))}
    </div>
  );
}
