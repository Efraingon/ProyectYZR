"use client";

import * as React from "react";
import Link from "next/link";
import type { DirectoryUser } from "@/lib/user-directory";
import { SearchIcon, ArrowRightIcon } from "@/components/ui/icons";

function getInitials(user: DirectoryUser): string {
  const source = user.full_name?.trim() || user.username || user.email || "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function roleBadge(role: string) {
  if (role === "admin") {
    return <span className="inline-flex items-center rounded-full border border-accent/50 bg-accent/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-accent">Admin</span>;
  }
  if (role === "demo") {
    return <span className="inline-flex items-center rounded-full border border-primary/50 bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-primary">Demo</span>;
  }
  return <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Usuario</span>;
}

export function UsersDirectory({ initialUsers, currentUserId }: { initialUsers: DirectoryUser[]; currentUserId: string }) {
  const [query, setQuery] = React.useState("");

  const users = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initialUsers;
    return initialUsers.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [initialUsers, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {initialUsers.length} usuario(s) en el directorio · perfiles en solo lectura
          </p>
        </div>
        <label className="relative block sm:w-72">
          <span className="sr-only">Buscar usuario</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, usuario o email…"
            className="h-11 w-full rounded-md border border-border bg-background-deep pl-9 pr-3 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </label>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-background-deep">
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Usuario</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Email</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Rol</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Estado</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Último acceso</th>
              <th className="px-4 py-3 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Perfil</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-border/70 transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs font-semibold text-accent">
                      {getInitials(user)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">{user.full_name || "—"}</span>
                        {user.id === currentUserId && (
                          <span className="rounded-full border border-success/50 bg-success/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-widest text-success">Tú</span>
                        )}
                      </div>
                      <span className="block truncate font-mono text-[11px] text-primary">@{user.username}</span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                <td className="px-4 py-3">{roleBadge(user.role)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${user.is_active ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                      {user.is_active ? "Activo" : "Inactivo"}
                    </span>
                    <span className={`font-mono text-[9px] uppercase tracking-widest ${user.email_verified ? "text-success" : "text-warning"}`}>
                      {user.email_verified ? "email verificado" : "email sin verificar"}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {user.last_login ? new Date(user.last_login).toLocaleDateString() : "Nunca"}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`/users/${user.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    Ver perfil
                    <ArrowRightIcon className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {users.length === 0 && (
        <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          {initialUsers.length === 0 ? "No hay usuarios registrados" : `Sin resultados para «${query}»`}
        </div>
      )}
    </div>
  );
}
