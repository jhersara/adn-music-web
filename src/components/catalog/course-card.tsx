import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Music2 } from "lucide-react";
import { type Course, courseLabel, formatPrice, getEnabledModalities, labelFor, modalityLine } from "@/lib/courses";
import { getInstruments } from "@/lib/instruments";

const STORAGE_HOST = "qudiuffkkwtgbvykgfmz.supabase.co";

/** Solo mostramos imágenes de nuestro Storage; cualquier otra URL usa el marcador. */
export function courseImage(url: string | null) {
  if (!url) return null;
  try {
    return new URL(url).hostname === STORAGE_HOST ? url : null;
  } catch {
    return null;
  }
}

export function CourseCover({ course, sizes, priority }: { course: Course; sizes: string; priority?: boolean }) {
  const src = courseImage(course.image_url);
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-surface-2">
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div aria-hidden="true" className="grid h-full place-items-center text-muted-2">
          <Music2 size={36} />
        </div>
      )}
    </div>
  );
}

export async function CourseCard({ course }: { course: Course }) {
  const [instruments, enabled] = await Promise.all([getInstruments(), getEnabledModalities()]);
  const instrument = courseLabel(course, instruments);
  const modes = modalityLine(course, enabled);
  const href = course.slug ? `/cursos/${course.slug}` : "/cursos";
  return (
    <article className="group relative flex flex-col gap-4">
      <CourseCover course={course} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        <span className="rounded-full border border-line px-2.5 py-1">{instrument}</span>
        {modes && <span className="rounded-full border border-line px-2.5 py-1">{modes}</span>}
        <span className="rounded-full border border-line px-2.5 py-1">{labelFor.level(course.level)}</span>
      </div>
      <h2 className="display text-[1.6rem] transition-colors group-hover:text-brand">
        <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
          {course.title}
        </Link>
      </h2>
      {course.short_description && <p className="-mt-2 line-clamp-2 text-sm text-muted">{course.short_description}</p>}
      <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
        <p className="font-extrabold tabular-nums">
          {formatPrice(course.price, course.currency)}
          {course.compare_at_price && (
            <s className="ml-2 text-sm font-normal text-muted">{formatPrice(course.compare_at_price, course.currency)}</s>
          )}
        </p>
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
