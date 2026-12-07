"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  adminListUsersAction,
  adminUpdateUserAction,
  adminDeleteUserAction,
  adminCreateUserAction,
} from "@/app/actions/auth";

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

function SubmitButton({ label = "Guardar" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 items-center justify-center rounded-md bg-primary px-6 font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Guardando…" : label}
    </button>
  );
}

function DeleteButton({ userId, onDeleted }: { userId: string; onDeleted: () => void }) {
  const [state, formAction] = useActionState(adminDeleteUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  React.useEffect(() => {
    if (state.success) onDeleted();
  }, [state.success, onDeleted]);

  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="user_id" value={userId} />
      <button
        type="submit"
        disabled={pending}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-60"
        title="Eliminar usuario"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </form>
  );
}

function CreateUserForm({ onCreated }: { onCreated: () => void }) {
  const [state, formAction] = useActionState(adminCreateUserAction, { error: null, success: false });
  const { pending } = useFormStatus();
  const [showForm, setShowForm] = React.useState(false);

  React.useEffect(() => {
    if (state.success) {
      setShowForm(false);
      onCreated();
    }
  }, [state.success, onCreated]);

  if (!showForm) {
    return (
      <button
        type="button"
        onClick={() => setShowForm(true)}
        className="flex h-11 items-center gap-2 rounded-md bg-primary px-5 font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary"
      >
        + Crear usuario
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-background-deep p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Nuevo usuario</h2>
        <button
          type="button"
          onClick={() => setShowForm(false)}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ✕ Cancelar
        </button>
      </div>

      <form action={formAction} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="new_username" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Usuario *
          </label>
          <input
            id="new_username"
            name="username"
            type="text"
            required
            minLength={3}
            className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
            placeholder="juanperez"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="new_full_name" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Nombre completo *
          </label>
          <input
            id="new_full_name"
            name="full_name"
            type="text"
            required
            className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
            placeholder="Juan Pérez"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="new_email" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Email *
          </label>
          <input
            id="new_email"
            name="email"
            type="email"
            required
            className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
            placeholder="usuario@empresa.com"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="new_password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Contraseña * (mín. 8)
          </label>
          <input
            id="new_password"
            name="password"
            type="password"
            required
            minLength={8}
            className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
            placeholder="••••••••"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="new_role" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Rol
          </label>
          <select
            id="new_role"
            name="role"
            defaultValue="user"
            className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
          >
            <option value="user">Usuario</option>
            <option value="admin">Administrador</option>
            <option value="demo">Demo</option>
          </select>
        </div>

        <div className="sm:col-span-2 flex items-center gap-4">
          <SubmitButton label="Crear usuario" />
          {state.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}
        </div>
      </form>
    </div>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = React.useState<User[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadUsers = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminListUsersAction();
      if (result.error) {
        setError(result.error);
      } else {
        setUsers(result.users);
        setError(null);
      }
    } catch (e) {
      setError("Error al cargar usuarios");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const refresh = loadUsers;

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Administración de usuarios</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {users.length} usuario(s) registrado(s)
          </p>
        </div>
      </div>

      <CreateUserForm onCreated={refresh} />

      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-background-deep">
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Usuario</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Nombre</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Email</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Rol</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Activo</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Verificado</th>
              <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Último login</th>
              <th className="px-4 py-3 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-border/70">
                <td className="px-4 py-3 font-mono text-sm text-primary">{user.username || "—"}</td>
                <td className="px-4 py-3 font-medium">{user.full_name}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                <td className="px-4 py-3">
                  <RoleSelect userId={user.id} role={user.role} onUpdated={refresh} />
                </td>
                <td className="px-4 py-3">
                  <ActiveToggle userId={user.id} isActive={user.is_active} onUpdated={refresh} />
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${user.email_verified ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                    {user.email_verified ? "✓" : "✗"}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {user.last_login ? new Date(user.last_login).toLocaleDateString() : "Nunca"}
                </td>
                <td className="px-4 py-3 text-right">
                  <DeleteButton userId={user.id} onDeleted={refresh} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {users.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">No hay usuarios registrados</div>
      )}
    </div>
  );
}

function RoleSelect({ userId, role, onUpdated }: { userId: string; role: string; onUpdated: () => void }) {
  const [state, formAction] = useActionState(adminUpdateUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  React.useEffect(() => {
    if (state.success) onUpdated();
  }, [state.success, onUpdated]);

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
        className="h-9 w-full rounded-md border border-border bg-background-deep px-2 font-mono text-sm text-foreground outline-none focus:border-primary"
      >
        <option value="user">Usuario</option>
        <option value="admin">Admin</option>
        <option value="demo">Demo</option>
      </select>
    </form>
  );
}

function ActiveToggle({ userId, isActive, onUpdated }: { userId: string; isActive: boolean; onUpdated: () => void }) {
  const [state, formAction] = useActionState(adminUpdateUserAction, { error: null, success: false });
  const { pending } = useFormStatus();

  React.useEffect(() => {
    if (state.success) onUpdated();
  }, [state.success, onUpdated]);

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

export default function AdminUsersPageWrapper() {
  return <AdminUsersPage />;
}
