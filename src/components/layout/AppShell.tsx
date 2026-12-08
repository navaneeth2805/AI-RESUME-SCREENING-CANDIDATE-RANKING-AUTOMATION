"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Briefcase,
  Inbox,
  Users,
  Trophy,
  Star,
  Kanban,
  Calendar,
  Sparkles,
  BarChart3,
  Plug,
  Workflow,
  ShieldCheck,
  Settings,
  Search,
  Bell,
  Plus,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  CheckCheck,
} from "lucide-react";
import { AppModeProvider, useAppContext } from "./DemoModeContext";
import { StatusBadge } from "@/components/ui/GlassCard";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Job Openings", icon: Briefcase },
  { href: "/resumes", label: "Resume Inbox", icon: Inbox },
  { href: "/candidates", label: "Candidates", icon: Users },
  { href: "/ranking", label: "Candidate Ranking", icon: Trophy },
  { href: "/shortlisted", label: "Shortlisted", icon: Star },
  { href: "/pipeline", label: "Recruitment Pipeline", icon: Kanban },
  { href: "/interviews", label: "Interviews", icon: Calendar },
  { href: "/ai-analysis", label: "AI Analysis", icon: Sparkles },
  { href: "/analytics", label: "Analytics & Reports", icon: BarChart3 },
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/automation", label: "Automation Center", icon: Workflow },
  { href: "/audit-logs", label: "Audit Logs", icon: ShieldCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  isDemo: boolean;
  createdAt: string;
}

function InnerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAppContext();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    jobs: Array<{ id: string; jobId: string; title: string; department: string }>;
    candidates: Array<{ id: string; candidateId: string; fullName: string; email: string | null }>;
    applications: Array<{ id: string; candidateId: string; candidateName: string; jobTitle: string; matchScore: number | null }>;
  } | null>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    void fetchNotifications();
    const interval = setInterval(fetchNotifications, 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        setSearchResults(await res.json());
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    void fetchNotifications();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
              active
                ? "bg-gradient-to-r from-violet-600/30 to-cyan-500/15 text-white border border-violet-500/35 shadow-glow"
                : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 ${
                active ? "text-violet-300" : "text-slate-400 group-hover:text-cyan-300"
              }`}
            />
            {(!collapsed || isMobile) && (
              <span className="truncate">{item.label}</span>
            )}
            {active && (!collapsed || isMobile) && (
              <span className="ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#06B6D4]" />
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#080B16] text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-white/10 bg-[#0B1020]/85 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? "w-[74px]" : "w-[260px]"
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center shadow-glow">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-white">TalentAI</p>
                <p className="text-[10px] font-mono text-cyan-300/80 uppercase tracking-wider">
                  WF08 Platform
                </p>
              </div>
            </Link>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition mx-auto"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks(false)}

        <div className="p-3 border-t border-white/10">
          <div className="glass-panel rounded-xl p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-500/25 border border-violet-400/30 flex items-center justify-center text-xs font-bold text-violet-200 shrink-0">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user.role.replace("_", " ")}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              className="relative z-10 w-72 bg-[#0B1020] border-r border-white/10 flex flex-col h-full"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
                <span className="text-sm font-semibold text-white">TalentAI WF08</span>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavLinks(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 border-b border-white/10 bg-[#080B16]/80 backdrop-blur-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 text-slate-300 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs, candidates, applications..."
                className="w-full rounded-xl bg-white/[0.05] border border-white/10 pl-9 pr-4 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-violet-500/60"
              />
              {searchResults && (
                <div className="absolute left-0 right-0 mt-2 glass-panel rounded-2xl p-3 border border-white/15 shadow-2xl z-50 max-h-80 overflow-y-auto space-y-2.5 bg-[#11182A]/95">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span>Search Results</span>
                    <button onClick={() => { setSearchQuery(""); setSearchResults(null); }} className="hover:text-white">
                      Clear
                    </button>
                  </div>
                  {searchResults.jobs.length === 0 &&
                  searchResults.candidates.length === 0 &&
                  searchResults.applications.length === 0 ? (
                    <p className="text-xs text-slate-400 px-1 py-2">No matching records found.</p>
                  ) : (
                    <>
                      {searchResults.jobs.map((j) => (
                        <Link
                          key={j.id}
                          href={`/jobs?selected=${j.id}`}
                          onClick={() => setSearchResults(null)}
                          className="block rounded-xl px-2.5 py-2 hover:bg-white/5 text-xs"
                        >
                          <span className="text-cyan-300 font-mono mr-2">{j.jobId}</span>
                          <span className="text-white font-medium">{j.title}</span>
                          <span className="text-slate-400 ml-2">· {j.department}</span>
                        </Link>
                      ))}
                      {searchResults.candidates.map((c) => (
                        <Link
                          key={c.id}
                          href={`/candidates/${c.id}`}
                          onClick={() => setSearchResults(null)}
                          className="block rounded-xl px-2.5 py-2 hover:bg-white/5 text-xs"
                        >
                          <span className="text-violet-300 font-mono mr-2">{c.candidateId}</span>
                          <span className="text-white font-medium">{c.fullName}</span>
                          <span className="text-slate-400 ml-2">{c.email || "No email"}</span>
                        </Link>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Actions */}
            <Link
              href="/jobs?new=1"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white transition shadow-glow"
            >
              <Plus className="w-3.5 h-3.5" />
              New Job
            </Link>
            <Link
              href="/resumes"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              Upload
            </Link>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-violet-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-panel bg-[#11182A]/95 rounded-2xl p-4 border border-white/15 shadow-2xl z-50">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-white">Notifications</h4>
                    <button
                      onClick={markAllRead}
                      className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.link || "/dashboard"}
                          onClick={() => setNotifOpen(false)}
                          className={`block rounded-xl p-2.5 border transition ${
                            n.read
                              ? "bg-white/[0.02] border-white/5 opacity-70"
                              : "bg-violet-500/10 border-violet-500/25"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{n.title}</span>
                            {n.isDemo && <StatusBadge tone="warning">Demo</StatusBadge>}
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{n.message}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sign out */}
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-red-500/15 border border-white/10 text-slate-300 hover:text-red-300 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Human-in-the-loop compliance banner */}
        <div className="px-4 lg:px-6 py-2 border-b border-white/[0.06] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            <strong className="text-violet-300">AI Advisory Safeguard:</strong> Scores represent job-relevance evidence only. No candidate is auto-rejected or auto-hired.
          </span>
          <span className="font-mono text-slate-400">
            Org: {user.organizationName} · Role: {user.role}
          </span>
        </div>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: {
    userId: string;
    organizationId: string;
    organizationName: string;
    email: string;
    name: string;
    role: "ADMIN" | "HR_MANAGER" | "RECRUITER" | "VIEWER";
  };
}) {
  return (
    <AppModeProvider user={user}>
      <InnerShell>{children}</InnerShell>
    </AppModeProvider>
  );
}
