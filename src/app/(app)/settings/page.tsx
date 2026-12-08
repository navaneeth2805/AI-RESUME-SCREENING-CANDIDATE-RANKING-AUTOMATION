"use client";

import React, { useEffect, useState } from "react";
import { Settings, Users, Sliders, Shield, Save, UserPlus } from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

export default function SettingsPage() {
  const { user } = useAppContext();
  const { toast } = useToast();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [orgName, setOrgName] = useState("");
  const [retentionDays, setRetentionDays] = useState(365);
  const [maxFileMb, setMaxFileMb] = useState(10);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "RECRUITER", password: "" });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      setUsers(data.users || []);
      if (data.organization) {
        setOrgName(data.organization.name);
        setRetentionDays(data.organization.settingsJson?.dataRetentionDays || 365);
        setMaxFileMb(Math.round((data.organization.settingsJson?.maxFileBytes || 10485760) / (1024 * 1024)));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveOrgSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: orgName,
        settingsJson: {
          dataRetentionDays: Number(retentionDays),
          maxFileBytes: Number(maxFileMb) * 1024 * 1024,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Save failed", description: data.error, variant: "error" });
      return;
    }
    toast({ title: "Organization settings updated", variant: "success" });
    await load();
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ createUser: newUser }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Failed to add user", description: data.error, variant: "error" });
      return;
    }
    toast({ title: `Added ${newUser.email}`, variant: "success" });
    setNewUser({ name: "", email: "", role: "RECRUITER", password: "" });
    await load();
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-violet-400" /> Workspace Settings & Governance
        </h1>
        <p className="text-sm text-slate-400">
          Manage organization profile, RBAC users, retention limits, and compliance controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <form onSubmit={saveOrgSettings} className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" /> Organization Profile & Retention
            </h3>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Organization Name</label>
              <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="glass-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Data Retention (Days)</label>
                <input type="number" value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value))} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Max Resume Size (MB)</label>
                <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="glass-input" />
              </div>
            </div>
            <button
              type="submit"
              disabled={user.role !== "ADMIN"}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" /> Save Settings {user.role !== "ADMIN" && "(Admin Only)"}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" /> AI Fairness & Regulatory Governance
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Deterministic scoring (<code className="text-cyan-300">wf08-score-v1</code>) reads only whitelisted job-relevant attributes and enforces <code className="text-emerald-300">protected_attributes_used=false</code> on every audit record.
          </p>
          <p className="text-xs text-slate-400">
            Before production deployment, complete legal review against applicable hiring, privacy, and AI regulations (GDPR, EU AI Act, NYC LL144).
          </p>
        </GlassCard>
      </div>

      {/* Team & RBAC */}
      <GlassCard className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-violet-400" /> Users & RBAC Permissions ({users.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Department</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-medium text-white">{u.name}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{u.email}</td>
                  <td className="py-2.5 pr-3"><StatusBadge tone="violet">{u.role}</StatusBadge></td>
                  <td className="py-2.5 pr-3 text-slate-400">{u.department || "—"}</td>
                  <td className="py-2.5"><StatusBadge tone={u.isActive ? "success" : "danger"}>{u.isActive ? "Active" : "Disabled"}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {user.role === "ADMIN" && (
          <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-white/10">
            <input required value={newUser.name} onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))} placeholder="Full Name" className="glass-input" />
            <input required type="email" value={newUser.email} onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))} placeholder="Email" className="glass-input" />
            <select value={newUser.role} onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))} className="glass-input">
              <option value="ADMIN">ADMIN</option>
              <option value="HR_MANAGER">HR_MANAGER</option>
              <option value="RECRUITER">RECRUITER</option>
              <option value="VIEWER">VIEWER</option>
            </select>
            <input required type="password" value={newUser.password} onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))} placeholder="Temp Password" className="glass-input" />
            <button type="submit" className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center justify-center gap-1">
              <UserPlus className="w-3.5 h-3.5" /> Add User
            </button>
          </form>
        )}
      </GlassCard>
    </div>
  );
}
