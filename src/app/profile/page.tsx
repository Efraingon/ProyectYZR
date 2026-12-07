"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { changePasswordAction, updateProfileAction, resendVerificationEmailAction, type ChangePasswordState, type ProfileState } from "@/app/actions/auth";
import { redirect } from "next/navigation";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60">
      {pending ? "Guardando…" : "Guardar cambios"}
    </button>
  );
}

export function ProfilePage() {
  const [passwordState, passwordAction] = useActionState(changePasswordAction, { error: null, success: false });
  const [profileState, profileAction] = useActionState(updateProfileAction, { error: null, success: false });
  const [verifyState, verifyAction] = useActionState(resendVerificationEmailAction, { error: null });

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mi perfil</h1>
        <p className="mt-1 text-sm text-muted-foreground">Gestionar mi información personal y seguridad</p>
      </div>

      {/* Información personal */}
      <section className="panel p-6 space-y-6">
        <h2 className="text-lg font-semibold">Información personal</h2>
        <form action={profileAction} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="full_name" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Nombre completo
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              autoComplete="name"
              required
              className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Correo electrónico
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>

          {profileState.error && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{profileState.error}</p>
          )}
          {profileState.success && (
            <p className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">Perfil actualizado correctamente</p>
          )}

          <SubmitButton />
        </form>
      </section>

      {/* Cambio de contraseña */}
      <section className="panel p-6 space-y-6">
        <h2 className="text-lg font-semibold">Cambiar contraseña</h2>
        <form action={passwordAction} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="current_password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Contraseña actual
            </label>
            <input
              id="current_password"
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
              className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="new_password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Nueva contraseña
            </label>
            <input
              id="new_password"
              name="new_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="confirm_password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Confirmar nueva contraseña
            </label>
            <input
              id="confirm_password"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              required
              className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />
          </div>

          {passwordState.error && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{passwordState.error}</p>
          )}
          {passwordState.success && (
            <p className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">Contraseña actualizada correctamente</p>
          )}

          <SubmitButton />
        </form>
      </section>

      {/* Verificación de email */}
      <section className="panel p-6 space-y-6">
        <h2 className="text-lg font-semibold">Verificación de email</h2>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Verifica tu correo electrónico para acceder a todas las funcionalidades.
          </p>
          <form action={verifyAction} className="flex items-center gap-4">
            <button
              type="submit"
              className="flex h-11 items-center justify-center rounded-md border border-border bg-background-deep px-4 font-mono text-xs font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              Reenviar email de verificación
            </button>
            {verifyState.error && (
              <p className="text-sm text-destructive">{verifyState.error}</p>
            )}
          </form>
        </div>
      </section>

      {/* Sesiones activas */}
      <section className="panel p-6">
        <h2 className="text-lg font-semibold">Sesiones activas</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Próximamente: ver y revocar sesiones activas
        </p>
      </section>
    </div>
  );
}

export default function ProfilePageWrapper() {
  return <ProfilePage />;
}
