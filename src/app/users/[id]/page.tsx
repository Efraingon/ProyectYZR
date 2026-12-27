import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { findDirectoryUser } from "@/lib/user-directory";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ArrowRightIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

function getInitials(fullName: string, username: string, email: string): string {
  const source = fullName?.trim() || username || email || "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/70 py-4 sm:flex-row sm:items-center sm:gap-6">
      <dt className="w-44 shrink-0 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  );
}

export default async function UserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;

  const user = await findDirectoryUser(id);
  if (!user) notFound();

  const isSelf = user.id === session.sub;
  const canManage = session.role === "admin" || session.role === "demo";

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <AppSidebar active="usuarios" session={{ name: session.name, email: session.email, role: session.role }} />

      <div className="min-w-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[var(--hairline)] bg-card/70 px-6 backdrop-blur-sm lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>WORKSPACE</span>
            <span className="text-primary">/</span>
            <Link href="/users" className="transition-colors hover:text-primary">USUARIOS</Link>
            <span className="text-primary">/</span>
            <span className="text-foreground">@{user.username.toUpperCase()}</span>
          </div>
          <span className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-primary">
            Perfil
          </span>
        </header>

        <main className="px-6 py-8 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-3xl space-y-6">
            <Link
              href="/users"
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
            >
              ← Volver al directorio
            </Link>

            <div className="rounded-lg border border-border bg-card/60 p-6 lg:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xl font-semibold text-accent">
                    {getInitials(user.full_name, user.username, user.email)}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold tracking-tight">{user.full_name || "Sin nombre"}</h1>
                      {isSelf && (
                        <span className="rounded-full border border-success/50 bg-success/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-success">Tu perfil</span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-sm text-primary">@{user.username}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {isSelf && (
                    <Link
                      href="/profile"
                      className="flex h-11 items-center gap-2 rounded-md bg-primary px-5 font-mono text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-secondary"
                    >
                      Editar mi perfil
                    </Link>
                  )}
                  {!isSelf && canManage && (
                    <Link
                      href="/admin/users"
                      className="flex h-11 items-center gap-2 rounded-md border border-border px-5 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      Gestionar
                      <ArrowRightIcon className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>

              <dl className="mt-6">
                <InfoRow label="Email" value={<span className="font-mono text-sm">{user.email}</span>} />
                <InfoRow
                  label="Rol"
                  value={
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest ${
                        user.role === "admin"
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : user.role === "demo"
                            ? "border-primary/50 bg-primary/10 text-primary"
                            : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {user.role === "admin" ? "Administrador" : user.role === "demo" ? "Demo" : "Usuario"}
                    </span>
                  }
                />
                <InfoRow
                  label="Estado"
                  value={
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${user.is_active ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                      {user.is_active ? "● Activo" : "● Inactivo"}
                    </span>
                  }
                />
                <InfoRow
                  label="Email verificado"
                  value={
                    <span className={`font-mono text-xs uppercase tracking-widest ${user.email_verified ? "text-success" : "text-warning"}`}>
                      {user.email_verified ? "Sí, verificado" : "Pendiente de verificación"}
                    </span>
                  }
                />
                <InfoRow label="Miembro desde" value={<span className="text-sm text-muted-foreground">{formatDate(user.created_at)}</span>} />
                <InfoRow label="Último acceso" value={<span className="text-sm text-muted-foreground">{user.last_login ? formatDate(user.last_login) : "Nunca ha iniciado sesión"}</span>} />
              </dl>
            </div>

            <p className="text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Los perfiles del directorio son de solo lectura
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
