import { PanelShell } from "@/components/panel/panel-shell";

const ITEMS = [
  { href: "/panel", label: "Resumen" },
  { href: "/panel/cursos", label: "Mis cursos" },
  { href: "/panel/calendario", label: "Calendario" },
  { href: "/panel/tareas", label: "Tareas" },
  { href: "/panel/pagos", label: "Pagos" },
  { href: "/panel/formularios", label: "Formularios" },
  { href: "/panel/perfil", label: "Mi perfil" },
];

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <PanelShell items={ITEMS} label="Secciones de mi panel">
      {children}
    </PanelShell>
  );
}
