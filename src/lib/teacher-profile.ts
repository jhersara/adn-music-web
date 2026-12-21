import "server-only";
import { courseImage } from "@/components/catalog/course-card";
import { type Course, formatPrice, getEnabledModalities, labelFor } from "@/lib/courses";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import { getInstruments, instrumentOf, instrumentPhoto } from "@/lib/instruments";
import { MODALITIES, type ModalityKey, offersOf } from "@/lib/modalities";
import { getPublicTeacher, getPublicTeachers, type PublicReview, type PublicTeacher } from "@/lib/teachers-public";
import { BUSINESS, whatsappLink } from "@/lib/business";

export type TeacherCourse = {
  course: Course;
  href: string;
  cover: string;
  instrument: string;
  level: string;
  modalities: string[];
  from: string | null;
  manyPrices: boolean;
};

export type TeacherView = {
  teacher: PublicTeacher;
  courses: TeacherCourse[];
  reviews: PublicReview[];
  teaches: { name: string; photo: string }[];
  modalities: string[];
  hero: string;
  avatar: string | null;
  privateHref: string | null;
  privateCourse: TeacherCourse | null;
};

const fallbackPhoto = SECTION_DEFAULTS.learn.cards[0].photo;

/** Perfil público del maestro: sus datos, cursos con foto y precio, lo que enseña y cómo pedir clase 1 a 1. */
export async function getTeacherProfile(id: string): Promise<TeacherView | null> {
  const [data, instruments, enabled] = await Promise.all([getPublicTeacher(id), getInstruments(), getEnabledModalities()]);
  if (!data) return null;
  const { teacher, reviews } = data;

  const courses: TeacherCourse[] = data.courses.map((course) => {
    const inst = instrumentOf(course, instruments);
    const offers = offersOf(course, enabled);
    const prices = offers.map((o) => o.price);
    const min = prices.length ? Math.min(...prices) : null;
    return {
      course,
      href: course.slug ? `/cursos/${course.slug}` : "/cursos",
      cover: courseImage(course.image_url) ?? instrumentPhoto(inst) ?? fallbackPhoto,
      instrument: inst?.name ?? labelFor.category(course.category),
      level: labelFor.level(course.level),
      modalities: offers.map((o) => o.label),
      from: min == null ? null : formatPrice(min, course.currency),
      manyPrices: new Set(prices).size > 1,
    };
  });

  const teaches = [...new Map(courses.map((c) => [c.instrument, { name: c.instrument, photo: c.cover }])).values()];
  const offered = new Set<ModalityKey>();
  for (const c of data.courses) for (const o of offersOf(c, enabled)) offered.add(o.key);
  const modalities = MODALITIES.filter((m) => offered.has(m.key)).map((m) => m.label);

  // Foto de ambiente: la del instrumento de su especialidad, o la de su primer curso.
  const spec = (teacher.specialty ?? "").toLowerCase();
  const specInst = instruments.find((i) => spec && (i.name.toLowerCase() === spec || spec.includes(i.name.toLowerCase())));
  const hero = instrumentPhoto(specInst) ?? courses[0]?.cover ?? fallbackPhoto;

  const privateCourse = courses.find((c) => offersOf(c.course, enabled).some((o) => o.key === "private")) ?? null;
  const privateHref =
    whatsappLink(`Hola, quiero una clase 1 a 1 con ${teacher.name}. Me interesa trabajar: `) ??
    (BUSINESS.email ? `mailto:${BUSINESS.email}?subject=${encodeURIComponent(`Clase 1 a 1 con ${teacher.name}`)}` : null);

  return { teacher, courses, reviews, teaches, modalities, hero, avatar: courseImage(teacher.avatar_url), privateHref, privateCourse };
}

export type TeacherListItem = {
  teacher: PublicTeacher;
  href: string;
  avatar: string | null;
  courses: number;
  instruments: number;
  cover: string;
};

/** Maestros activos con lo que muestra /maestros: foto, cursos e instrumentos. */
export async function getTeacherList(): Promise<TeacherListItem[]> {
  const teachers = await getPublicTeachers();
  const items = await Promise.all(
    teachers.map(async (t) => {
      const v = await getTeacherProfile(t.id);
      if (!v) return null;
      return { teacher: t, href: `/maestros/${t.slug}`, avatar: v.avatar, courses: v.courses.length, instruments: v.teaches.length, cover: v.hero };
    }),
  );
  return items.filter((i): i is TeacherListItem => i !== null);
}
