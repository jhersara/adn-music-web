import { PanelShell } from "@/components/panel/panel-shell";

const ITEMS = [
  { href: "/docente", label: "Resumen" },
  { href: "/docente/calendario", label: "Calendario" },
  { href: "/docente/clases", label: "Clases" },
  { href: "/docente/estudiantes", label: "Estudiantes" },
  { href: "/docente/cursos", label: "Mis cursos" },
  { href: "/docente/contenido", label: "Contenido" },
  { href: "/docente/tareas", label: "Tareas" },
  { href: "/docente/rendimiento", label: "Rendimiento" },
  { href: "/docente/pagos", label: "Mis pagos" },
  { href: "/docente/perfil", label: "Mi perfil" },
];

export default function TeacherLayout({ children }: LayoutProps<"/docente">) {
  return (
    <PanelShell items={ITEMS} label="Secciones del panel del maestro">
      {children}
    </PanelShell>
  );
}
