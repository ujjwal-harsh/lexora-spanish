import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { Shield, Check, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Lexora" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

function AdminPage() {
  const qc = useQueryClient();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return setIsAdmin(false);
      const { data } = await db
        .from("user_roles")
        .select("role")
        .eq("user_id", u.user.id)
        .eq("role", "admin")
        .maybeSingle();
      setIsAdmin(!!data);
    })();
  }, []);

  const submissions = useQuery({
    queryKey: ["admin", "submissions"],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data } = await db
        .from("submissions")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(50);
      return (data ?? []) as Array<{
        id: string;
        user_id: string;
        payload: { spanish: string; english: string };
        created_at: string;
      }>;
    },
  });

  const users = useQuery({
    queryKey: ["admin", "users"],
    enabled: !!isAdmin,
    queryFn: async () => {
      try {
        // 1. Try RPC function get_registered_users first
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: rpcData, error: rpcError } = await supabase.rpc(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          "get_registered_users" as any,
        );
        if (rpcError) {
          console.error("get_registered_users RPC error:", rpcError);
        }
        if (!rpcError && rpcData && Array.isArray(rpcData) && rpcData.length > 0) {
          return rpcData as Array<{
            id: string;
            email: string | null;
            display_name: string | null;
            is_admin?: boolean;
            created_at: string;
          }>;
        }
      } catch (err) {
        console.warn("RPC get_registered_users unavailable, using profiles table fallback:", err);
      }

      // 2. Fallback: Query profiles & user_roles table directly
      const { data: profilesData } = await db
        .from("profiles")
        .select("id, display_name, created_at")
        .order("created_at", { ascending: false });

      const { data: rolesData } = await db.from("user_roles").select("user_id, role");
      const adminSet = new Set(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (rolesData ?? []).filter((r: any) => r.role === "admin").map((r: any) => r.user_id),
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (profilesData ?? []).map((p: any) => ({
        id: p.id,
        email: null,
        display_name: p.display_name,
        is_admin: adminSet.has(p.id),
        created_at: p.created_at,
      }));
    },
  });

  const decide = async (
    id: string,
    approve: boolean,
    payload: { spanish: string; english: string },
    uid: string,
  ) => {
    if (approve) {
      const { error } = await db.from("words").insert({
        user_id: uid,
        spanish: payload.spanish,
        english: payload.english,
        source: "submission",
      });
      if (error) return toast.error(error.message);
    }
    const { data: u } = await supabase.auth.getUser();
    await db
      .from("submissions")
      .update({
        status: approve ? "approved" : "rejected",
        reviewed_by: u.user?.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin", "submissions"] });
    toast.success(approve ? "Approved" : "Rejected");
  };

  if (isAdmin === null)
    return <div className="p-10 text-sm text-muted-foreground">Checking access…</div>;
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <Shield className="mx-auto h-8 w-8 text-muted-foreground" />
        <h1 className="mt-4 font-display text-3xl">Admins only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This section is restricted to workspace administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 md:px-10">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">Administration</p>
      <h1 className="mt-2 font-display text-4xl">Admin</h1>

      <section className="mt-8 card-quiet">
        <div className="border-b border-border px-5 py-3">
          <h2 className="font-display text-xl">Moderation queue</h2>
        </div>
        <ul className="divide-y divide-border">
          {(submissions.data ?? []).length === 0 && (
            <li className="px-5 py-6 text-sm text-muted-foreground">No pending submissions.</li>
          )}
          {(submissions.data ?? []).map((s) => (
            <li key={s.id} className="flex items-center justify-between px-5 py-3">
              <div className="min-w-0">
                <div className="font-display italic">{s.payload?.spanish}</div>
                <div className="text-xs text-muted-foreground">— {s.payload?.english}</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => decide(s.id, true, s.payload, s.user_id)}
                  className="flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  onClick={() => decide(s.id, false, s.payload, s.user_id)}
                  className="flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs text-destructive"
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 card-quiet">
        <div className="border-b border-border px-5 py-3">
          <h2 className="font-display text-xl">Users</h2>
        </div>
        <ul className="divide-y divide-border">
          {users.isLoading && (
            <li className="px-5 py-6 text-sm text-muted-foreground">Loading users…</li>
          )}
          {!users.isLoading && (users.data ?? []).length === 0 && (
            <li className="px-5 py-6 text-sm text-muted-foreground">No registered users found.</li>
          )}
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {(users.data ?? []).map((u: any) => (
            <li key={u.id} className="flex items-center justify-between px-5 py-3 text-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-medium text-foreground">
                  <span>{u.email ?? u.display_name ?? "—"}</span>
                  {u.is_admin && (
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-primary uppercase">
                      Admin
                    </span>
                  )}
                </div>
                {u.email && u.display_name && (
                  <div className="text-xs text-muted-foreground">{u.display_name}</div>
                )}
              </div>
              <div className="text-xs text-muted-foreground">
                Joined {new Date(u.created_at).toLocaleDateString()}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
