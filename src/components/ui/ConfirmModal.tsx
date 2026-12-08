"use client";

import React, { useState } from "react";
import { AlertTriangle, X } from "lucide-react";

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  requireReason = false,
  minReasonLength = 10,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  requireReason?: boolean;
  minReasonLength?: number;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const reasonValid = !requireReason || reason.trim().length >= minReasonLength;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonValid) return;
    setSubmitting(true);
    try {
      await onConfirm(reason.trim());
      setReason("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-2xl max-w-md w-full p-6 border border-white/15 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                danger ? "bg-red-500/15 text-red-400" : "bg-violet-500/15 text-violet-400"
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{description}</p>

        {requireReason && (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Human Decision Reason (minimum {minReasonLength} characters)
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document objective, job-related criteria for this decision..."
              className="glass-input"
              required
            />
            <p className="text-[11px] text-slate-400 mt-1">
              {reason.trim().length}/{minReasonLength} characters minimum
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!reasonValid || submitting}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white transition disabled:opacity-40 ${
              danger
                ? "bg-red-600 hover:bg-red-500"
                : "bg-violet-600 hover:bg-violet-500"
            }`}
          >
            {submitting ? "Processing..." : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
