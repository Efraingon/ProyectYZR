"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { resetPasswordAction } from "@/app/actions/auth";
import Link from "next/link";

interface ResetPasswordFormProps {
  token: string | undefined;
}

const initialState: { error: string | null; success: boolean } = { error: null, success: false };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Actualizando…" : "Restablecer contraseña"}
    </button>
  );
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [state, formAction] = useActionState(resetPasswordAction, { error: null, success: false });

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="token" value={token ?? ""} />

      <div className="space-y-2">
        <label htmlFor="password" className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Nueva contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="h-11 w-full rounded-md border border-border bg-background-deep px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
          placeholder="••••••••"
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
          placeholder="••••••••"
        />
      </div>

      {state.error ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <div className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
          Contraseña restablecida correctamente.{" "}
          <Link href="/login" className="text-primary hover:underline font-medium">
            Inicia sesión
          </Link>
        </div>
      ) : (
        <SubmitButton />
      )}
    </form>
  );
}
