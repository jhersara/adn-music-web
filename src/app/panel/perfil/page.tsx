import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProfileForm } from "@/components/panel/profile-form";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = { title: "Mi perfil", robots: { index: false } };

async function Profile() {
  const { profile, email } = await requireUser("/panel/perfil");
  return (
    <>
      <ProfileForm profile={profile} email={email} />
      <div className="mt-14 grid max-w-2xl gap-3 border-t border-line pt-8 text-sm text-muted">
        <p>
          ¿Quieres cambiar tu contraseña? <Link href="/cuenta/nueva-clave" className="font-bold text-paper hover:text-brand">Cámbiala aquí</Link>.
        </p>
        <p>
          Para cambiar tu correo, descargar tus datos o cerrar tu cuenta, escríbenos. Así lo indica nuestra{" "}
          <Link href="/privacidad" className="font-bold text-paper hover:text-brand">Política de privacidad</Link>.
        </p>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mi perfil</h1>
      <Suspense fallback={<div className="h-96 max-w-2xl animate-pulse rounded-3xl bg-surface" />}>
        <Profile />
      </Suspense>
    </>
  );
}
