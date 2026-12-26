"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Face } from "@/components/dash/Face";
import { PERSON } from "@/components/dash/menu";
import { PageHead } from "@/components/dash/PageHead";
import { Children } from "@/components/settings/Children";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { PasswordForm } from "@/components/settings/PasswordForm";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRoleContext } from "@/hooks/useRoleContext";
import { useToast } from "@/hooks/use-toast";
import { ROLE_LABELS, ROLES } from "@/lib/constants";
import { copyText } from "@/lib/copy-text";
import { getUserProfile } from "@/lib/handlers/users";
import { getErrorMessage } from "@/lib/utils";

export default function Profile() {
  const { role, userId = "", rename } = useRoleContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = ["profile", userId];
  const { data: user, error } = useQuery({
    queryKey,
    queryFn: () => getUserProfile(userId),
    enabled: Boolean(userId),
    staleTime: 0,
    // Isian yang sedang diketik tidak diganti saat kembali ke jendela ini.
    refetchOnWindowFocus: false,
  });

  const copyId = async () => {
    try {
      await copyText(userId);
      toast({ title: "ID siswa disalin" });
    } catch {
      toast({ title: "Belum tersalin", description: `ID siswa: ${userId}` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title={user?.name ?? "Profil saya"}
        picture={<Face who={PERSON[role]} />}
        facts={user ? [ROLE_LABELS[role]] : []}
        isLoading={!user && !error}
      />
      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Profil belum bisa dimuat.")}
        </p>
      )}
      {user && (
        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList>
            <TabsTrigger value="profile">Data diri</TabsTrigger>
            {role === ROLES.PARENT && (
              <TabsTrigger value="children">Anak</TabsTrigger>
            )}
            <TabsTrigger value="password">Kata sandi</TabsTrigger>
            <TabsTrigger value="notifications">Notifikasi</TabsTrigger>
          </TabsList>
          <TabsContent value="profile" className="space-y-6">
            <ProfileForm
              key={user.id}
              user={user}
              onSaved={(updated) => {
                queryClient.setQueryData(queryKey, updated);
                rename?.(updated.name);
              }}
            />
            {role === ROLES.STUDENT && (
              <div className="list">
                <div className="list-row">
                  <div className="what">
                    <strong>ID siswa</strong>
                    <p className="break-all">{userId}</p>
                    <p>Orang tuamu memakai ini saat mendaftar.</p>
                  </div>
                  <div className="end">
                    <Button variant="outline" size="sm" onClick={copyId}>
                      Salin
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>
          {role === ROLES.PARENT && (
            <TabsContent value="children">
              <Children userId={userId} />
            </TabsContent>
          )}
          <TabsContent value="password">
            <PasswordForm />
          </TabsContent>
          <TabsContent value="notifications">
            <NotificationSettings />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
