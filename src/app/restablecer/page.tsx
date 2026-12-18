import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

type Params = Promise<Record<string, string | string[] | undefined>>;

async function Reset({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  // Enlace estándar de Supabase (?code=…): lo cambia por sesión en /auth/callback.
  const code = one("code");
  if (code) redirect(`/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent("/cuenta/nueva-clave")}`);

  const tokenHash = one("token_hash");
  if (!tokenHash) {
    return (
      <div className="grid gap-5">
        <p className="text-muted">Este enlace no está completo. Pide uno nuevo desde «¿Olvidaste tu contraseña?».</p>
        <Link href="/recuperar" className="btn btn-primary h-13 w-full text-[15px]">
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }
  return <ResetPasswordForm tokenHash={tokenHash} />;
}

export default function RestablecerPage({ searchParams }: { searchParams: Params }) {
  return (
    <AuthShell title="Nueva contraseña" intro="Elige una contraseña que no uses en otros sitios.">
      <Suspense>
        <Reset searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
