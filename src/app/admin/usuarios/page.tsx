import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { UserEditor, type AdminUser } from "@/components/admin/people";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { ROLE_OPTIONS, date, labelOf } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Usuarios" };

const ROLE_TABS = [
  { value: "", label: "Todos" },
  { value: "student", label: "Estudiantes" },
  { value: "teacher", label: "Maestros" },
  { value: "admin", label: "Administradores" },
];

async function Users({ searchParams }: { searchParams: PageProps<"/admin/usuarios">["searchParams"] }) {
  const { supabase, me } = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const rol = typeof sp.rol === "string" && ROLE_OPTIONS.some((r) => r.value === sp.rol) ? sp.rol : "";

  const { data, error } = await supabase.rpc("get_admin_users", { p_search: q || null, p_role: rol || null });
  const raw = (data ?? []) as (AdminUser & { createdAt: string })[];
  const teacherIds = raw.filter((u) => u.role === "teacher").map((u) => u.id);
  const { data: perms } = teacherIds.length
    ? await supabase.from("profiles").select("id,can_create_courses").in("id", teacherIds).returns<{ id: string; can_create_courses: boolean }[]>()
    : { data: [] as { id: string; can_create_courses: boolean }[] };
  const users = raw.map((u) => ({ ...u, canCreateCourses: Boolean(perms?.find((p) => p.id === u.id)?.can_create_courses) }));

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Filtrar por rol" className="flex flex-wrap gap-1">
          {ROLE_TABS.map((r) => (
            <Link
              key={r.value || "all"}
              href={{ pathname: "/admin/usuarios", query: { ...(q ? { q } : {}), ...(r.value ? { rol: r.value } : {}) } }}
              aria-current={rol === r.value ? "page" : undefined}
              className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
            >
              {r.label}
            </Link>
          ))}
        </nav>
        <form role="search" className="relative sm:w-80">
          {rol && <input type="hidden" name="rol" value={rol} />}
          <label htmlFor="q-users" className="sr-only">Buscar usuario</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            id="q-users"
            name="q"
            defaultValue={q}
            placeholder="Buscar por nombre o correo"
            className="h-10 w-full rounded-full border border-line-strong bg-surface pr-4 pl-10 text-[15px] placeholder:text-muted-2 focus:border-paper focus:outline-none"
          />
        </form>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">No se pudieron cargar los usuarios.</p>
      ) : users.length === 0 ? (
        <EmptyState title={q || rol ? "Nadie coincide con la búsqueda." : "Aún no hay usuarios."} />
      ) : (
        <>
          <p className="mb-3 text-xs text-muted" aria-live="polite">
            {users.length === 100 ? "Mostrando los 100 más recientes. Usa la búsqueda para encontrar a alguien." : `${users.length} usuarios`}
          </p>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {users.map((u) => (
              <li key={u.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-start">
                <div className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-bold">
                    {u.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="truncate">{u.name}</span>
                      <Badge tone={u.role === "admin" ? "brand" : u.role === "teacher" ? "success" : "neutral"}>{labelOf(ROLE_OPTIONS, u.role)}</Badge>
                      {u.role === "teacher" && u.canCreateCourses && <Badge tone="brand">Crea cursos</Badge>}
                      {!u.isActive && <Badge tone="danger">Desactivado</Badge>}
                      {u.id === me.id && <span className="text-xs text-muted">(tú)</span>}
                    </p>
                    <p className="truncate text-sm text-muted">{u.email} · desde {date(u.createdAt)}</p>
                  </div>
                </div>
                <div className="sm:min-w-[120px] sm:text-right">
                  <UserEditor user={u} isSelf={u.id === me.id} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function UsersPage(props: PageProps<"/admin/usuarios">) {
  return (
    <>
      <PageHeader title="Usuarios" description="Estudiantes, maestros y administradores. Cambia roles, edita perfiles de maestros, da permiso para crear cursos, desactiva o borra cuentas." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Users searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
