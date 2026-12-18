import { PanelShell } from "@/components/panel/panel-shell";

export default function TeacherLayout({ children }: LayoutProps<"/docente">) {
  return <PanelShell area="teacher">{children}</PanelShell>;
}
