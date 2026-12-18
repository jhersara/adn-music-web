import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Iniciar sesión", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthShell title="Bienvenido de nuevo" intro="Entra para ver tus cursos y tus próximas clases.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
