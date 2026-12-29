import { requireSession } from "@/lib/auth";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <AppSidebar active="resumen" session={{ name: session.name, email: session.email, role: session.role }} />

      <div className="min-w-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[var(--hairline)] bg-card/70 px-6 backdrop-blur-sm lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>WORKSPACE</span>
            <span className="text-primary">/</span>
            <span className="text-foreground">RESUMEN</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">
              {new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}
            </span>
            <span className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-primary">
              Workspace
            </span>
          </div>
        </header>

        <main id="resumen" className="space-y-8 px-6 py-8 lg:px-10 lg:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-primary">Panel general</p>
              <h1 className="mt-2 text-4xl font-bold tracking-tight text-foreground lg:text-5xl">
                Centro de <span className="text-primary">control</span>
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Proyectos, actividades y proyecciones en una sola vista.
              </p>
            </div>
          </div>

          <DashboardOverview />
        </main>
      </div>
    </div>
  );
}
