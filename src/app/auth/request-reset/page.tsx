import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { RequestResetForm } from "@/components/auth/request-reset-form";

export const dynamic = "force-dynamic";

export default async function RequestResetPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <main className="hairline-grid relative grid min-h-screen place-items-center overflow-hidden px-5 py-12">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-primary/20 blur-3xl" />

      <div className="relative grid w-full max-w-4xl gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="hidden flex-col justify-between rounded-xl border border-[var(--hairline)] bg-[hsl(var(--background-deep))] p-9 lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground accent-glow">
              PY
            </span>
            <div className="leading-tight">
              <p className="font-bold tracking-tight text-foreground">ProyectYZR</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary">Control center</p>
            </div>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-primary">Recuperar contraseña</p>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-foreground">
              Recupera el acceso a <span className="text-primary">tu cuenta</span>.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Ingresa tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña.
            </p>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Monrys palette · IBM Plex
          </p>
        </section>

        <section className="panel p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">Recuperar contraseña</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Restablecer contraseña</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Ingresa tu email y te enviaremos instrucciones para crear una nueva contraseña.
          </p>

          <div className="mt-8">
            <RequestResetForm />
          </div>

          <div className="mt-7 rounded-lg border border-[var(--hairline)] bg-background-deep p-4 text-xs leading-relaxed text-muted-foreground flex items-start gap-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary shrink-0">
              <span className="text-[10px]">←</span>
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Volver al login</p>
              <p className="mt-1"><a href="/login" className="text-primary hover:underline">Iniciar sesión</a></p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
