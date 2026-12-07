"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { requestPasswordResetAction } from "@/app/actions/auth";
import Link from "next/link";

const initialState: { error: string | null } = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Enviando…" : "Enviar enlace"}
    </button>
  );
}

export function RequestResetForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialState);

  return (
    <form action={formAction} className="space-y-5">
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

      {state.error ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : (
        <p className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
          Si el correo existe, recibirás un enlace para restablecer tu contraseña.
        </p>
      )}

      <SubmitButton />

      <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        ¿Recordaste tu contraseña?{" "}
        <Link href="/login" className="text-primary hover:text-secondary font-medium">
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
