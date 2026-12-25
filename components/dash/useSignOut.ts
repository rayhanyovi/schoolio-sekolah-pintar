import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/handlers/auth";

export function useSignOut() {
  const router = useRouter();
  const [isSigningOut, start] = useTransition();
  const signOut = () =>
    start(async () => {
      try {
        await logout();
      } finally {
        router.replace("/auth");
        router.refresh();
      }
    });
  return { isSigningOut, signOut };
}
