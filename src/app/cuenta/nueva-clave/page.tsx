import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { NewPasswordForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

export default function NuevaClavePage() {
  return (
    <AuthShell title="Nueva contraseña" intro="Elige una contraseña que no uses en otros sitios.">
      <NewPasswordForm />
    </AuthShell>
  );
}
