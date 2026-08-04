import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { useTheme } from "@/components/theme-provider";
import { Sun, Moon, Monitor } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Lexora" }, { name: "robots", content: "noindex" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [displayName, setDisplayName] = useState("");
  const [dailyGoal, setDailyGoal] = useState(600);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await db.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      if (data) {
        setDisplayName(data.display_name ?? "");
        setDailyGoal(data.daily_goal ?? 600);
      }
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await db
      .from("profiles")
      .update({ display_name: displayName, daily_goal: dailyGoal })
      .eq("id", u.user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
  };

  return (
    <div className="mx-auto max-w-xl px-6 py-10 md:px-10">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">Preferences</p>
      <h1 className="mt-2 font-display text-4xl">Settings</h1>

      <section className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">Display name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted-foreground">Daily review goal</span>
          <input
            type="number"
            min={5}
            max={500}
            value={dailyGoal}
            onChange={(e) => setDailyGoal(Number(e.target.value))}
            className="w-32 rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
          />
        </label>
        <button
          onClick={save}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl">Appearance</h2>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ThemeBtn
            active={theme === "light"}
            onClick={() => setTheme("light")}
            icon={<Sun className="h-4 w-4" />}
            label="Light"
          />
          <ThemeBtn
            active={theme === "dark"}
            onClick={() => setTheme("dark")}
            icon={<Moon className="h-4 w-4" />}
            label="Dark"
          />
          <ThemeBtn
            active={theme === "system"}
            onClick={() => setTheme("system")}
            icon={<Monitor className="h-4 w-4" />}
            label="System"
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl">Keyboard shortcuts</h2>
        <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
          <Row k="⌘K / /" v="Open command palette" />
          <Row k="Space" v="Reveal answer (in review)" />
          <Row k="1 / 2 / 3 / 4" v="Grade card: Again · Hard · Good · Easy" />
          <Row k="A" v="Add a word" />
        </ul>
      </section>
    </div>
  );
}

function ThemeBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-2 rounded-md border px-4 py-3 text-sm transition ${
        active ? "border-border-strong bg-secondary" : "border-border bg-surface-elevated"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex items-center justify-between">
      <span>{v}</span>
      <span className="kbd">{k}</span>
    </li>
  );
}
