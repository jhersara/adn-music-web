import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function RecuperarPage() {
  return (
    <AuthShell title="Recupera tu acceso" intro="Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.">
      <ForgotForm />
    </AuthShell>
  );
}
