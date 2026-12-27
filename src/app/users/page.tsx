import { requireSession } from "@/lib/auth";
import { collectDirectoryUsers } from "@/lib/user-directory";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { UsersDirectory } from "@/components/dashboard/users-directory";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const session = await requireSession();
  const users = await collectDirectoryUsers();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <AppSidebar active="usuarios" session={{ name: session.name, email: session.email, role: session.role }} />

      <div className="min-w-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[var(--hairline)] bg-card/70 px-6 backdrop-blur-sm lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>WORKSPACE</span>
            <span className="text-primary">/</span>
            <span className="text-foreground">USUARIOS</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">
              {new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}
            </span>
            <span className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-primary">
              Directorio
            </span>
          </div>
        </header>

        <main className="px-6 py-8 lg:px-10 lg:py-10">
          <UsersDirectory initialUsers={users} currentUserId={session.sub} />
        </main>
      </div>
    </div>
  );
}
