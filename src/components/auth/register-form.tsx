"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { registerAction, type RegisterState } from "@/app/actions/auth";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";

const initialState: RegisterState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Creando cuenta…" : "Crear cuenta"}
    </button>
  );
}

export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="username" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={30}
          className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
          placeholder="juanperez"
        />
        <p className="font-mono text-[10px] text-muted-foreground">Mínimo 3 caracteres. Será tu usuario para iniciar sesión.</p>
      </div>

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
          placeholder="Juan Pérez"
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
          placeholder="usuario@empresa.com"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
          placeholder="••••••••"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="confirm_password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Confirmar contraseña
        </label>
        <input
          id="confirm_password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          required
          className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
          placeholder="••••••••"
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </p>
      ) : null}

      <SubmitButton />

      <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="text-primary hover:text-secondary font-medium"
        >
          Inicia sesión
        </Link>
      </p>
    </form>
  );
}
