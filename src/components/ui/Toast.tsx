"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "error" | "info" | "warning";
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = React.createContext<ToastContextValue>({
  toast: () => {},
});

export function useToast() {
  return React.useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = React.useCallback((item: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {items.map((item) => {
          const border =
            item.variant === "error"
              ? "border-red-500/40"
              : item.variant === "warning"
                ? "border-amber-500/40"
                : item.variant === "success"
                  ? "border-emerald-500/40"
                  : "border-cyan-500/40";
          const Icon =
            item.variant === "error" || item.variant === "warning"
              ? AlertTriangle
              : item.variant === "success"
                ? CheckCircle2
                : Info;
          const iconColor =
            item.variant === "error"
              ? "text-red-400"
              : item.variant === "warning"
                ? "text-amber-400"
                : item.variant === "success"
                  ? "text-emerald-400"
                  : "text-cyan-400";

          return (
            <div
              key={item.id}
              className={`pointer-events-auto glass-panel rounded-2xl p-3.5 border ${border} flex items-start gap-3 shadow-2xl`}
            >
              <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconColor}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-100">{item.title}</p>
                {item.description && (
                  <p className="text-xs text-slate-400 mt-0.5 break-words">{item.description}</p>
                )}
              </div>
              <button
                onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                className="text-slate-400 hover:text-slate-200 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
