import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CertificateSheet } from "@/components/certificate-sheet";
import { PrintButton } from "@/components/admin/print-button";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = { title: "Mi certificado", robots: { index: false } };

async function Certificate({ params }: { params: PageProps<"/panel/certificados/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/panel/certificados/${id}`);
  const { data: c } = await supabase
    .from("certificates")
    .select("certificate_number,status,issued_at,student:profiles!fk_certificates_student_id(name),course:courses!fk_certificates_course_id(title,duration)")
    .eq("id", id)
    .eq("student_id", userId)
    .maybeSingle<{
      certificate_number: string;
      status: string;
      issued_at: string;
      student: { name: string } | null;
      course: { title: string; duration: string | null } | null;
    }>();
  if (!c || c.status !== "issued") notFound();

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/panel" className="text-sm font-bold text-muted hover:text-paper">← Volver a mi panel</Link>
        <PrintButton />
      </div>
      <CertificateSheet
        studentName={c.student?.name ?? "Estudiante"}
        courseTitle={c.course?.title ?? "Curso"}
        duration={c.course?.duration}
        issuedAt={c.issued_at}
        number={c.certificate_number}
      />
      <p className="mt-4 text-center text-xs text-muted print:hidden">Para guardarlo en PDF, elige «Guardar como PDF» al imprimir.</p>
    </>
  );
}

export default function MyCertificatePage({ params }: PageProps<"/panel/certificados/[id]">) {
  return (
    <Suspense fallback={<div className="aspect-[1.414] animate-pulse rounded-2xl bg-surface" />}>
      <Certificate params={params} />
    </Suspense>
  );
}
