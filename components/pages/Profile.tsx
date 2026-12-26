'use client';

import { useEffect, useState } from "react";
import { PageHead } from "@/components/dash/PageHead";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar,
  Lock,
  Camera,
  Save,
  Eye,
  EyeOff,
  Copy
} from "lucide-react";
import { useRouter } from "next/navigation";
import { isEmail } from "@/lib/email";
import { copyText } from "@/lib/copy-text";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ProfileSkeleton } from "@/components/dashboard/PageSkeletons";
import { ROLE_LABELS } from "@/lib/constants";
import { apiGet } from "@/lib/api-client";
import { changePassword } from "@/lib/handlers/auth";
import { getUserProfile, updateUserProfile } from "@/lib/handlers/users";
import { UserProfileSummary } from "@/lib/schemas";
import { format } from "date-fns";

interface ProfileData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  bio: string;
  birthDate: string;
  avatar?: string;
}

type SessionResponse = {
  userId: string;
};

const splitName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: "", lastName: "" };
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
  };
};

const joinName = (first?: string | null, last?: string | null) =>
  [first?.trim(), last?.trim()].filter(Boolean).join(" ");

const toProfileData = (user: UserProfileSummary): ProfileData => {
  // Admin bisa mengganti nama lengkapnya, jadi nama lengkap yang menentukan.
  const isInSync = joinName(user.firstName, user.lastName) === user.name;
  const { firstName, lastName } = isInSync
    ? { firstName: user.firstName ?? "", lastName: user.lastName ?? "" }
    : splitName(user.name ?? "");
  return {
    firstName,
    lastName,
    email: user.email ?? "",
    phone: user.phone ?? "",
    address: user.address ?? "",
    bio: user.bio ?? "",
    birthDate: user.birthDate ? format(user.birthDate, "yyyy-MM-dd") : "",
    avatar: user.avatarUrl ?? undefined,
  };
};

export default function Profile() {
  const { role } = useRoleContext();
  const { toast } = useToast();
  const router = useRouter();
  
  /** Yang tersimpan, dan isian yang sedang diubah. */
  const [saved, setSaved] = useState<ProfileData | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [tab, setTab] = useState("profile");
  const [isChanging, setIsChanging] = useState(false);

  useEffect(() => {
    let isActive = true;
    const loadProfile = async () => {
      setIsLoading(true);
      try {
        const session = await apiGet<SessionResponse>("/api/auth/session");
        if (!isActive) return;
        setUserId(session.userId);
        const data = await getUserProfile(session.userId);
        if (!isActive) return;
        setSaved(toProfileData(data));
        setProfile(toProfileData(data));
      } catch (error) {
        if (!isActive) return;
        toast({
          title: "Gagal memuat profil",
          description: error instanceof Error ? error.message : "Terjadi kesalahan",
        });
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    loadProfile();
    return () => {
      isActive = false;
    };
  }, [toast]);

  const handleSaveProfile = async () => {
    if (!userId || !profile) return;
    const firstName = profile.firstName.trim();
    const lastName = profile.lastName.trim();
    const fullName = joinName(firstName, lastName);
    const problem = !firstName
      ? "Nama depan wajib diisi."
      : profile.email !== saved?.email && !isEmail(profile.email)
        ? "Emailnya belum benar."
        : "";
    if (problem) {
      toast({
        title: "Belum tersimpan",
        description: problem,
        variant: "destructive",
      });
      return;
    }
    const payload = {
      firstName,
      lastName,
      email: profile.email.trim(),
      phone: profile.phone.trim(),
      address: profile.address.trim(),
      bio: profile.bio.trim(),
      avatarUrl: profile.avatar ?? null,
      birthDate: profile.birthDate ? profile.birthDate : null,
      name: fullName,
    };

    try {
      setIsSaving(true);
      const updated = await updateUserProfile(userId, payload);
      setSaved(toProfileData(updated));
      setProfile(toProfileData(updated));
      router.refresh();
      setIsEditing(false);
      toast({ title: "Berhasil", description: "Profil berhasil diperbarui" });
    } catch (error) {
      toast({
        title: "Gagal menyimpan",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (isChanging) return;
    if (passwords.new !== passwords.confirm) {
      toast({
        title: "Konfirmasi tidak cocok",
        description: "Ulangi konfirmasi kata sandi baru.",
        variant: "destructive",
      });
      return;
    }

    setIsChanging(true);
    try {
      await changePassword({
        currentPassword: passwords.current,
        newPassword: passwords.new,
        confirmPassword: passwords.confirm,
      });
      setPasswords({
        current: "",
        new: "",
        confirm: "",
      });
      toast({
        title: "Kata sandi diperbarui",
        description: "Kata sandi berhasil diganti.",
      });
    } catch (error) {
      toast({
        title: "Gagal mengubah kata sandi",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      });
    } finally {
      setIsChanging(false);
    }
  };

  const handleCopyStudentId = async () => {
    if (!userId) return;
    try {
      await copyText(userId);
      toast({
        title: "ID siswa disalin",
        description: "Bagikan ID ini ke orang tua untuk proses link akun.",
      });
    } catch {
      toast({
        title: "Gagal menyalin",
        description: "Silakan salin manual dari field ID siswa.",
        variant: "destructive",
      });
    }
  };

  const getInitials = () => {
    if (!saved) return "??";
    return `${saved.firstName.charAt(0)}${saved.lastName.charAt(0)}`.toUpperCase();
  };

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (!profile || !saved) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold text-muted-foreground">
            Profil belum tersedia
          </h2>
          <p className="text-sm text-muted-foreground">
            Muat ulang halaman ini, atau coba lagi sebentar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHead title="Profil saya" />

      {/* Profile Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Avatar */}
            <div className="relative">
              <Avatar className="h-24 w-24">
                <AvatarImage src={saved.avatar} />
                <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
              <Button 
                type="button"
                size="icon" 
                variant="secondary" 
                className="absolute bottom-0 right-0 h-8 w-8 rounded-full"
                aria-label="Ubah foto profil belum tersedia"
                disabled
              >
                <Camera className="h-4 w-4" />
              </Button>
            </div>

            {/* Basic Info */}
            <div className="text-center sm:text-left flex-1">
              <h2 className="text-xl font-bold">{saved.firstName} {saved.lastName}</h2>
              <p className="text-muted-foreground">{saved.email}</p>
              <p className="text-muted-foreground">{ROLE_LABELS[role]}</p>
              {role === "STUDENT" && userId && (
                <div className="mt-3 max-w-md space-y-2">
                  <Label htmlFor="student-id">ID Siswa (untuk akun orang tua)</Label>
                  <div className="flex items-center gap-2">
                    <Input id="student-id" value={userId} readOnly aria-readonly="true" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleCopyStudentId}
                      aria-label="Salin ID siswa"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

          {/* Edit Button */}
          <Button 
            variant={isEditing ? "secondary" : "default"}
            onClick={() => {
              setProfile(saved);
              setTab("profile");
              setIsEditing(!isEditing);
            }}
          >
            {isEditing ? "Batal" : "Edit Profil"}
          </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile">
            Informasi Profil
          </TabsTrigger>
          <TabsTrigger value="security">
            Keamanan
          </TabsTrigger>
        </TabsList>

        {/* Profile Info Tab */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Informasi Personal</CardTitle>
              <CardDescription>Nama, kontak, dan data lain di profil ini</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">Nama Depan</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="firstName"
                      value={profile.firstName}
                      name="firstName"
                      autoComplete="given-name"
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Nama Belakang</Label>
                    <Input
                      id="lastName"
                      value={profile.lastName}
                      name="lastName"
                      autoComplete="family-name"
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                      disabled={!isEditing}
                  />
                </div>
              </div>

              {/* Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      spellCheck={false}
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Nomor Telepon</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      type="tel"
                      name="phone"
                      autoComplete="tel"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      disabled={!isEditing}
                      className="pl-10"
                    />
                  </div>
                </div>
              </div>

              {/* Birth Date */}
              <div className="space-y-2">
                <Label htmlFor="birthDate">Tanggal Lahir</Label>
                <div className="relative max-w-xs">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="birthDate"
                      type="date"
                      name="birthDate"
                      autoComplete="bday"
                      value={profile.birthDate}
                      onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })}
                      disabled={!isEditing}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Address */}
              <div className="space-y-2">
                <Label htmlFor="address">Alamat</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Textarea
                    id="address"
                    name="address"
                    autoComplete="street-address"
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    disabled={!isEditing}
                    className="pl-10 min-h-[80px]"
                  />
                </div>
              </div>

              {/* Bio */}
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                  <Textarea
                    id="bio"
                    name="bio"
                    autoComplete="off"
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    disabled={!isEditing}
                    placeholder="Ceritakan sedikit tentang diri sendiri…"
                  rows={4}
                />
              </div>

              {isEditing && (
                <div className="flex justify-end">
                  <Button onClick={handleSaveProfile} disabled={isSaving}>
                    <Save className="h-4 w-4 mr-2" />
                    {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle>Ubah Kata sandi</CardTitle>
              <CardDescription>Minimal 8 karakter, jangan dipakai di tempat lain</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Kata Sandi Saat Ini</Label>
                <div className="relative max-w-md">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="currentPassword"
                    type={showPasswords.current ? "text" : "password"}
                    name="currentPassword"
                    autoComplete="current-password"
                    value={passwords.current}
                    onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                    className="pl-10 pr-10"
                    placeholder="Masukkan kata sandi saat ini…"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                    onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                    aria-label={showPasswords.current ? "Sembunyikan kata sandi saat ini" : "Tampilkan kata sandi saat ini"}
                  >
                    {showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="newPassword">Kata Sandi Baru</Label>
                <div className="relative max-w-md">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="newPassword"
                    type={showPasswords.new ? "text" : "password"}
                    name="newPassword"
                    autoComplete="new-password"
                    value={passwords.new}
                    onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                    className="pl-10 pr-10"
                    placeholder="Masukkan kata sandi baru…"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                    onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                    aria-label={showPasswords.new ? "Sembunyikan kata sandi baru" : "Tampilkan kata sandi baru"}
                  >
                    {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Minimal 8 karakter</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Konfirmasi Kata Sandi Baru</Label>
                <div className="relative max-w-md">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showPasswords.confirm ? "text" : "password"}
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={passwords.confirm}
                    onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                    className="pl-10 pr-10"
                    placeholder="Ulangi kata sandi baru…"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                    onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                    aria-label={showPasswords.confirm ? "Sembunyikan konfirmasi kata sandi baru" : "Tampilkan konfirmasi kata sandi baru"}
                  >
                    {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button 
                  onClick={handleChangePassword}
                  disabled={isChanging || !passwords.current || !passwords.new || !passwords.confirm}
                >
                  <Lock className="h-4 w-4 mr-2" />
                  Ubah Password
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}


