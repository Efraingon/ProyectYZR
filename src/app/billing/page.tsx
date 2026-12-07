import { requireSession } from "@/lib/auth";
import { fetchDemoProjects } from "@/lib/supabase/server";
import { DEMO_USER_ID } from "@/lib/constants";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { BillingWorkspace } from "@/components/billing/billing-workspace";

export const dynamic = "force-dynamic";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string | string[] }>;
}) {
  const session = await requireSession();
  const { projects, error } = await fetchDemoProjects(DEMO_USER_ID);
  const params = await searchParams;
  const requestedProject = typeof params.project === "string" ? params.project : null;
  const initialProjectId =
    requestedProject && projects.some((project) => project.id === requestedProject)
      ? requestedProject
      : "all";

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <AppSidebar active="facturacion" session={{ name: session.name, email: session.email, role: session.role }} />

      <div className="min-w-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[var(--hairline)] bg-card/70 px-6 backdrop-blur-sm lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>WORKSPACE</span>
            <span className="text-primary">/</span>
            <span className="text-foreground">FACTURACIÓN</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">
              {new Intl.DateTimeFormat("es-ES", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }).format(new Date())}
            </span>
            <span className="rounded-full border border-success/50 bg-success/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-success">
              Finanzas
            </span>
          </div>
        </header>

        <main className="px-6 py-8 lg:px-10 lg:py-10">
          {error ? (
            <div className="panel mb-6 border-l-4 border-l-destructive p-4 text-sm text-destructive">
              No se pudieron cargar los proyectos: {error}. La facturación demo sigue disponible, pero
              no podrá vincularse a proyectos hasta recuperar la conexión.
            </div>
          ) : null}
          <BillingWorkspace projects={projects} initialProjectId={initialProjectId} />
        </main>
      </div>
    </div>
  );
}
