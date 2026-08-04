import { Command } from "cmdk";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  BarChart3,
  Shield,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  LogOut,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "./theme-provider";

type Ctx = { open: boolean; setOpen: (o: boolean) => void };
const PaletteCtx = createContext<Ctx | null>(null);

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !isTypingTarget(e))) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  return (
    <PaletteCtx.Provider value={{ open, setOpen }}>
      {children}
      <CommandPalette open={open} setOpen={setOpen} />
    </PaletteCtx.Provider>
  );
}

export function useCommandPalette() {
  const c = useContext(PaletteCtx);
  if (!c) throw new Error("wrap in CommandPaletteProvider");
  return c;
}

function isTypingTarget(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  const tag = t.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || t.isContentEditable;
}

function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const navigate = useNavigate();
  const { setTheme } = useTheme();

  const go = useCallback(
    (to: string) => {
      setOpen(false);
      navigate({ to });
    },
    [navigate, setOpen],
  );

  const signOut = async () => {
    setOpen(false);
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/20 px-4 pt-24 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover shadow-2xl"
      >
        <Command label="Command menu" className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-border px-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Command.Input
              autoFocus
              placeholder="Search or type a command…"
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <span className="kbd">esc</span>
          </div>
          <Command.List className="max-h-[420px] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-8 text-center text-sm text-muted-foreground">
              Nothing found.
            </Command.Empty>

            <Command.Group
              heading="Navigate"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Item
                icon={<LayoutDashboard className="h-4 w-4" />}
                onSelect={() => go("/dashboard")}
                shortcut="G D"
              >
                Dashboard
              </Item>
              <Item
                icon={<Sparkles className="h-4 w-4" />}
                onSelect={() => go("/review")}
                shortcut="G R"
              >
                Start review session
              </Item>
              <Item
                icon={<BookOpen className="h-4 w-4" />}
                onSelect={() => go("/vocabulary")}
                shortcut="G V"
              >
                Vocabulary
              </Item>
              <Item
                icon={<BarChart3 className="h-4 w-4" />}
                onSelect={() => go("/stats")}
                shortcut="G S"
              >
                Statistics
              </Item>
              <Item icon={<Shield className="h-4 w-4" />} onSelect={() => go("/admin")}>
                Admin
              </Item>
              <Item icon={<Settings className="h-4 w-4" />} onSelect={() => go("/settings")}>
                Settings
              </Item>
            </Command.Group>

            <Command.Group
              heading="Create"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Item
                icon={<Plus className="h-4 w-4" />}
                onSelect={() => go("/vocabulary/new")}
                shortcut="A"
              >
                Add a word
              </Item>
              <Item icon={<Plus className="h-4 w-4" />} onSelect={() => go("/vocabulary/import")}>
                Import from paste
              </Item>
            </Command.Group>

            <Command.Group
              heading="Appearance"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Item
                icon={<Sun className="h-4 w-4" />}
                onSelect={() => {
                  setTheme("light");
                  setOpen(false);
                }}
              >
                Light theme
              </Item>
              <Item
                icon={<Moon className="h-4 w-4" />}
                onSelect={() => {
                  setTheme("dark");
                  setOpen(false);
                }}
              >
                Dark theme
              </Item>
              <Item
                icon={<Monitor className="h-4 w-4" />}
                onSelect={() => {
                  setTheme("system");
                  setOpen(false);
                }}
              >
                System theme
              </Item>
            </Command.Group>

            <Command.Group
              heading="Account"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Item icon={<LogOut className="h-4 w-4" />} onSelect={signOut}>
                Sign out
              </Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

function Item({
  icon,
  children,
  onSelect,
  shortcut,
}: {
  icon: ReactNode;
  children: ReactNode;
  onSelect: () => void;
  shortcut?: string;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-secondary"
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="kbd">{shortcut}</span>}
    </Command.Item>
  );
}
