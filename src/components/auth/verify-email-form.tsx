"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { verifyEmailAction, resendVerificationEmailAction } from "@/app/actions/auth";
import Link from "next/link";

interface VerifyEmailFormProps {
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
      {pending ? "Verificando…" : "Verificar email"}
    </button>
  );
}

export function VerifyEmailForm({ token }: VerifyEmailFormProps) {
  const [state, formAction] = useActionState(verifyEmailAction, initialState);
  const [resendState, resendAction] = useActionState(resendVerificationEmailAction, { error: null });

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    await resendAction(new FormData());
  };

  useEffect(() => {
    if (token) {
      const form = document.getElementById("verify-form") as HTMLFormElement;
      if (form) form.requestSubmit();
    }
  }, [token]);

  function renderStatus() {
    if (state.success) {
      return (
        <div className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success text-center">
          Email verificado correctamente.{" "}
          <Link href="/dashboard" className="text-primary hover:underline font-medium ml-2">
            Ir al dashboard
          </Link>
        </div>
      );
    }
    if (state.error) {
      return (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive text-center">
          {state.error}
          {token ? null : (
            <p className="mt-2">No se proporcionó un token de verificación válido.</p>
          )}
        </div>
      );
    }
    return (
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Verificando tu email automáticamente...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form id="verify-form" action={formAction} className="space-y-5" hidden>
        <input type="hidden" name="token" value={token ?? ""} />
        <SubmitButton />
      </form>

      {renderStatus()}

      <form onSubmit={handleResend} className="mt-4 flex items-center justify-center gap-4">
        <button
          type="submit"
          className="flex h-11 items-center justify-center rounded-md border border-border bg-background-deep px-4 font-mono text-xs font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          Reenviar email de verificación
        </button>
        {resendState.error && (
          <p className="text-sm text-destructive">{resendState.error}</p>
        )}
      </form>

      <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <Link href="/login" className="text-primary hover:text-secondary font-medium">
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
