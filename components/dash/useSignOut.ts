import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { logout } from "@/lib/handlers/auth";

export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSigningOut, start] = useTransition();
  const signOut = () =>
    start(async () => {
      try {
        await logout();
      } finally {
        // Akun berikutnya di peramban ini tidak melihat sisa data akun ini.
        queryClient.clear();
        router.replace("/auth");
        router.refresh();
      }
    });
  return { isSigningOut, signOut };
}
