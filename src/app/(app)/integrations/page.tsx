"use client";

import React, { useEffect, useState } from "react";
import { Plug, CheckCircle2, AlertTriangle, RefreshCw, KeyRound, Save } from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";

interface IntegrationItem {
  id: string;
  provider: string;
  displayName: string;
  category: string;
  status: string;
  enabled: boolean;
  configJson: Record<string, string>;
  hasSecrets: boolean;
  secretHints: Record<string, string>;
  lastTestedAt: string | null;
  lastError: string | null;
}

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<IntegrationItem | null>(null);
  const [secretInput, setSecretInput] = useState("");
  const [configInputs, setConfigInputs] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/integrations");
      const data = await res.json();
      setIntegrations(data.integrations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleTest = async (provider: string) => {
    setTesting(provider);
    try {
      const res = await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      toast({
        title: `${provider}: ${data.status}`,
        description: data.error || "Connection test succeeded.",
        variant: data.ok ? "success" : "warning",
      });
      await load();
    } finally {
      setTesting(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const secrets: Record<string, string> = {};
    if (secretInput.trim()) {
      if (editing.provider === "TELEGRAM") secrets.botToken = secretInput.trim();
      else if (editing.provider === "SLACK") secrets.webhookUrl = secretInput.trim();
      else secrets.apiKey = secretInput.trim();
    }

    const res = await fetch(`/api/integrations/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: true,
        configJson: configInputs,
        secrets,
      }),
    });
    if (res.ok) {
      toast({ title: `Saved ${editing.displayName} configuration`, variant: "success" });
      setEditing(null);
      setSecretInput("");
      await load();
    } else {
      const d = await res.json();
      toast({ title: "Save failed", description: d.error, variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Plug className="w-6 h-6 text-violet-400" /> Integrations Center
        </h1>
        <p className="text-sm text-slate-400">
          Configure encrypted credentials and verify connections. Statuses strictly reflect live checks and WF08 integration capabilities (generic HTTP adapters are labeled honestly).
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {integrations.map((item) => {
            const tone =
              item.status === "CONNECTED"
                ? "success"
                : item.status === "ERROR"
                  ? "danger"
                  : item.status === "NEEDS_CONFIGURATION"
                    ? "warning"
                    : "neutral";

            return (
              <GlassCard key={item.id} className="p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-cyan-300">{item.category}</span>
                      <h3 className="text-base font-semibold text-white">{item.displayName}</h3>
                    </div>
                    <StatusBadge tone={tone}>
                      {item.status === "CONNECTED" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {item.status.replace(/_/g, " ")}
                    </StatusBadge>
                  </div>

                  {item.hasSecrets && (
                    <p className="text-[11px] font-mono text-emerald-300 flex items-center gap-1">
                      <KeyRound className="w-3 h-3" /> Secret configured ({Object.values(item.secretHints)[0] || "env"})
                    </p>
                  )}
                  {item.lastError && (
                    <p className="text-[11px] text-amber-300">{item.lastError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
                  <button
                    onClick={() => {
                      setEditing(item);
                      setConfigInputs(item.configJson || {});
                      setSecretInput("");
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
                  >
                    Configure
                  </button>
                  <button
                    disabled={testing === item.provider}
                    onClick={() => handleTest(item.provider)}
                    className="px-3 py-1.5 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/30 text-violet-200 flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${testing === item.provider ? "animate-spin" : ""}`} />
                    Test Connection
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form onSubmit={handleSave} className="glass-panel bg-[#10172A] rounded-2xl max-w-md w-full p-6 space-y-4 border border-white/15">
            <h3 className="text-base font-semibold text-white">Configure {editing.displayName}</h3>
            {Object.entries(configInputs).map(([k, v]) => (
              <div key={k}>
                <label className="block text-xs text-slate-300 mb-1 capitalize">{k}</label>
                <input
                  value={v || ""}
                  onChange={(e) => setConfigInputs((prev) => ({ ...prev, [k]: e.target.value }))}
                  className="glass-input"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                API Key / Webhook Secret / Bot Token (Encrypted at rest, leave blank to keep existing)
              </label>
              <input
                type="password"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="Enter new secret..."
                className="glass-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white flex items-center gap-1">
                <Save className="w-3.5 h-3.5" /> Save Encrypted Config
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
