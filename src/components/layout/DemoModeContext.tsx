"use client";

import React, { createContext, useContext, useState } from "react";

export type DataScopeMode = "all" | "demo" | "production";

interface AppModeContextValue {
  mode: DataScopeMode;
  setMode: (mode: DataScopeMode) => void;
  user: {
    userId: string;
    organizationId: string;
    organizationName: string;
    email: string;
    name: string;
    role: "ADMIN" | "HR_MANAGER" | "RECRUITER" | "VIEWER";
  };
}

const AppModeContext = createContext<AppModeContextValue | null>(null);

export function AppModeProvider({
  children,
  user,
}: {
  children: React.ReactNode;
  user: AppModeContextValue["user"];
}) {
  const [mode, setMode] = useState<DataScopeMode>("all");

  return (
    <AppModeContext.Provider value={{ mode, setMode, user }}>
      {children}
    </AppModeContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppModeContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppModeProvider");
  return ctx;
}
