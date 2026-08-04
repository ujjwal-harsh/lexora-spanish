import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  BarChart3,
  Shield,
  Settings,
  Command as CommandIcon,
  LogOut,
  Plus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { db, type ProfileRow } from "@/lib/db";
import { useCommandPalette } from "./command-palette";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { setOpen } = useCommandPalette();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [isAdmin, setIsAdmin] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return null;
      const { data } = await db.from("profiles").select("*").eq("id", user.user.id).maybeSingle();
      return (data as ProfileRow) ?? null;
    },
  });

  useEffect(() => {
    (async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;
      const { data } = await db
        .from("user_roles")
        .select("role")
        .eq("user_id", user.user.id)
        .eq("role", "admin")
        .maybeSingle();
      setIsAdmin(!!data);
    })();
  }, []);

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const nav = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, shortcut: "G D" },
    { to: "/review", label: "Review", icon: Sparkles, shortcut: "G R" },
    { to: "/vocabulary", label: "Vocabulary", icon: BookOpen, shortcut: "G V" },
    { to: "/stats", label: "Stats", icon: BarChart3, shortcut: "G S" },
  ];

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface px-4 py-5 md:flex">
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1">
          <span className="font-display text-2xl leading-none">Lexora</span>
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">beta</span>
        </Link>

        <button
          onClick={() => setOpen(true)}
          className="mt-6 flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-muted-foreground transition hover:border-border-strong"
        >
          <CommandIcon className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">Search or run…</span>
          <span className="kbd">⌘K</span>
        </button>

        <nav className="mt-6 flex flex-1 flex-col gap-0.5">
          {nav.map((item) => {
            const basePath = item.to.endsWith("/") ? item.to.slice(0, -1) : item.to;
            const active =
              pathname === item.to || pathname === basePath || pathname.startsWith(basePath + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <item.icon className="h-4 w-4" />
                <span className="flex-1">{item.label}</span>
                <span className="kbd opacity-0 group-hover:opacity-100">{item.shortcut}</span>
              </Link>
            );
          })}

          {isAdmin && (
            <Link
              to="/admin"
              className={`mt-4 flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                pathname.startsWith("/admin")
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <Shield className="h-4 w-4" />
              Admin
            </Link>
          )}
        </nav>

        <div className="mt-4 space-y-1 border-t border-border pt-4">
          <Link
            to="/vocabulary/new"
            className="flex items-center gap-3 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Add a word
          </Link>
          <Link
            to="/settings"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground"
          >
            <Settings className="h-4 w-4" /> Settings
          </Link>
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
          {profile && (
            <div className="mt-2 truncate px-3 pt-2 text-xs text-muted-foreground">
              {profile.display_name ?? "Learner"}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 md:hidden">
          <Link to="/dashboard" className="font-display text-xl">
            Lexora
          </Link>
          <button
            onClick={() => setOpen(true)}
            className="ml-auto flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs text-muted-foreground"
          >
            <CommandIcon className="h-3 w-3" /> Menu
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>

        {/* Mobile bottom nav */}
        <nav className="grid grid-cols-4 border-t border-border bg-surface md:hidden">
          {nav.map((item) => {
            const basePath = item.to.endsWith("/") ? item.to.slice(0, -1) : item.to;
            const active =
              pathname === item.to || pathname === basePath || pathname.startsWith(basePath + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center gap-1 py-2 text-[11px] ${
                  active ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
