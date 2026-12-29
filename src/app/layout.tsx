import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers";
import { UserScope } from "@/components/user-scope";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "ProyectYZR - Registro de Proyectos",
  description: "Aplicación web de registro y gestión de proyectos con Next.js y Supabase",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Lee la sesión para exponer el userId a los componentes cliente (aislamiento por usuario).
  const session = await getSession();
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AppProviders>
          <UserScope userId={session?.sub ?? null}>{children}</UserScope>
        </AppProviders>
      </body>
    </html>
  );
}
