import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CertificateSheet } from "@/components/certificate-sheet";
import { PrintButton } from "@/components/admin/print-button";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Certificado" };

async function Certificate({ params }: { params: PageProps<"/admin/certificados/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: c } = await supabase
    .from("certificates")
    .select("certificate_number,status,issued_at,revoked_reason,student:profiles!fk_certificates_student_id(name),course:courses!fk_certificates_course_id(title,duration)")
    .eq("id", id)
    .maybeSingle<{
      certificate_number: string;
      status: string;
      issued_at: string;
      revoked_reason: string | null;
      student: { name: string } | null;
      course: { title: string; duration: string | null } | null;
    }>();
  if (!c) notFound();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <PrintButton />
        {c.status === "revoked" && <p className="text-sm text-danger">Este certificado está revocado: {c.revoked_reason}</p>}
      </div>
      <CertificateSheet
        studentName={c.student?.name ?? "Estudiante"}
        courseTitle={c.course?.title ?? "Curso"}
        duration={c.course?.duration}
        issuedAt={c.issued_at}
        number={c.certificate_number}
      />
    </>
  );
}

export default function CertificatePage({ params }: PageProps<"/admin/certificados/[id]">) {
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Certificado" back={{ href: "/admin/certificados", label: "Certificados" }} />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Certificate params={params} />
      </Suspense>
    </>
  );
}
