"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { adminListUsersAction, adminUpdateUserAction, adminDeleteUserAction } from "@/app/actions/auth";

interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  last_login: string | null;
}

interface UsersState {
  users: User[];
  error: string | null;
}

const initialState: UsersState = { users: [], error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60">
      {pending ? "Guardando…" : "Guardar"}
    </button>
  );
}

function DeleteButton({ userId }: { userId: string }) {
  const [state, formAction] = useActionState(adminDeleteUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="user_id" value={userId} />
      <button
        type="submit"
        disabled={pending}
        className="flex h-11 w-11 items-center justify-center rounded-md border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-60"
        title="Eliminar usuario"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
      </button>
    </form>
  );
}

function RoleSelect({ userId, role }: { userId: string; role: string }) {
  const [state, formAction] = useActionState(adminUpdateUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="is_active" value="true" />
      <select
        name="role"
        value={role}
        onChange={(e) => {
          const form = e.target.closest("form") as HTMLFormElement;
          if (form) form.requestSubmit();
        }}
        disabled={pending}
        className="h-10 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors focus:border-primary"
      >
        <option value="user">Usuario</option>
        <option value="admin">Administrador</option>
        <option value="demo">Demo</option>
      </select>
    </form>
  );
}

function ActiveToggle({ userId, isActive }: { userId: string; isActive: boolean }) {
  const [state, formAction] = useActionState(adminUpdateUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="role" value="user" />
      <label className="inline-flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          name="is_active"
          checked={isActive}
          onChange={(e) => {
            (e.target as HTMLInputElement).value = String(e.target.checked);
            const form = e.target.closest("form") as HTMLFormElement;
            if (form) form.requestSubmit();
          }}
          disabled={pending}
          className="h-4 w-4 rounded border border-border accent-primary"
        />
      </label>
    </form>
  );
}

export function AdminUsersPage() {
  const [state, formAction] = useActionState(adminListUsersAction, { users: [], error: null });
  const { pending } = useFormStatus();

  React.useEffect(() => {
    if (state.error) {
      console.error("Error loading users:", state.error);
    }
  }, [state.error]);

  if (pending) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {state.error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Administración de usuarios</h1>
          <p className="mt-1 text-sm text-muted-foreground">Gestionar usuarios, roles y estado de cuentas</p>
        </div>
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-background-deep">
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Usuario</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Nombre</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Email</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Rol</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Estado</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Email verificado</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Último login</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Creado</th>
              <th className="px-4 py-3 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {state.users.map((user) => (
              <tr key={user.id} className="border-b border-border/70">
                <td className="px-4 py-3 font-mono text-sm text-primary">{user.username || "—"}</td>
                <td className="px-4 py-3 font-medium">{user.full_name}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                <td className="px-4 py-3">
                  <select
                    name="role"
                    value={user.role}
                    onChange={(e) => {
                      const form = e.target.closest("form") as HTMLFormElement;
                      if (form) form.requestSubmit();
                    }}
                    className="h-10 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors focus:border-primary"
                  >
                    <option value="user">Usuario</option>
                    <option value="admin">Administrador</option>
                    <option value="demo">Demo</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={user.is_active}
                      onChange={(e) => {
                        const form = e.target.closest("form") as HTMLFormElement;
                        if (form) form.requestSubmit();
                      }}
                      className="h-4 w-4 rounded border border-border accent-primary"
                    />
                  </label>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${user.email_verified ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                    {user.email_verified ? "✓ Verificado" : "✗ Pendiente"}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{user.last_login ? new Date(user.last_login).toLocaleDateString() : "Nunca"}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{new Date(user.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-right">
                  <form action={async (formData) => {
                    const res = await fetch("/api/admin/delete-user", {
                      method: "POST",
                      body: new URLSearchParams({ user_id: user.id })
                    });
                    if (res.ok) window.location.reload();
                  }} className="inline">
                    <button
                      type="submit"
                      className="flex h-11 w-11 items-center justify-center rounded-md border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
                      title="Eliminar usuario"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {state.users.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">No hay usuarios registrados</div>
      )}
    </div>
  );
}

export default async function AdminUsersPageWrapper() {
  return <AdminUsersPage />;
}
