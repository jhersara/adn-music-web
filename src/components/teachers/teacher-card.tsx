import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Star } from "lucide-react";
import { courseImage } from "@/components/catalog/course-card";
import { initials, type PublicTeacher } from "@/lib/teachers-public";

export function TeacherAvatar({ teacher, size, sizes, priority }: { teacher: PublicTeacher; size: string; sizes: string; priority?: boolean }) {
  const src = courseImage(teacher.avatar_url);
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border border-line bg-surface-2 ${size}`}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <span aria-hidden="true" className="display grid h-full place-items-center text-brand">
          {initials(teacher.name)}
        </span>
      )}
    </div>
  );
}

export function Rating({ teacher }: { teacher: PublicTeacher }) {
  const count = Number(teacher.rating_count ?? 0);
  if (!count) return <span className="text-sm text-muted">Maestro nuevo</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Star size={15} className="fill-brand text-brand" aria-hidden="true" />
      <strong className="tabular-nums">{Number(teacher.rating_average ?? 0).toFixed(1)}</strong>
      <span className="text-muted">
        · {count} {count === 1 ? "reseña" : "reseñas"}
      </span>
    </span>
  );
}

export function TeacherCard({ teacher }: { teacher: PublicTeacher }) {
  return (
    <article className="group relative flex flex-col gap-5 rounded-3xl border border-line bg-surface p-7 transition-colors hover:border-line-strong">
      <div className="flex items-center gap-4">
        <TeacherAvatar teacher={teacher} size="size-16" sizes="64px" />
        <div className="min-w-0">
          <h3 className="display flex items-center gap-2 text-[1.5rem] transition-colors group-hover:text-brand">
            <Link href={`/maestros/${teacher.slug}`} className="truncate after:absolute after:inset-0 focus-visible:outline-none">
              {teacher.name}
            </Link>
            {teacher.official_badge && (
              <BadgeCheck size={20} className="shrink-0 text-brand" aria-label={teacher.official_badge_label || "Maestro verificado"} />
            )}
          </h3>
          <p className="truncate text-sm text-muted">{teacher.specialty || "Maestro de música"}</p>
        </div>
      </div>
      {teacher.bio && <p className="line-clamp-3 text-sm text-paper/85">{teacher.bio}</p>}
      <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
        <Rating teacher={teacher} />
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-full border border-line-strong transition-all duration-300 group-hover:rotate-45 group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand"
        >
          <ArrowUpRight size={16} />
        </span>
      </div>
    </article>
  );
}
