import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default function RegistroPage() {
  return (
    <AuthShell title="Crea tu cuenta" intro="Con tu cuenta puedes inscribirte en cursos, pagar en línea y entrar a tus clases en vivo.">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
