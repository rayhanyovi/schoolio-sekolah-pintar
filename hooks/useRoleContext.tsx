'use client';

import * as React from "react";
import { Role } from "@/lib/constants";

interface RoleContextValue {
  role: Role;
  userId?: string;
  userName?: string;
  /** Nama di menu ikut berubah setelah profil disimpan. */
  rename?: (name: string) => void;
}

const RoleContext = React.createContext<RoleContextValue | null>(null);

interface RoleProviderProps extends RoleContextValue {
  children: React.ReactNode;
}

export function RoleProvider({ role, userId, userName, rename, children }: RoleProviderProps) {
  return (
    <RoleContext.Provider value={{ role, userId, userName, rename }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRoleContext() {
  const context = React.useContext(RoleContext);
  if (!context) {
    throw new Error("useRoleContext must be used within RoleProvider");
  }
  return context;
}
