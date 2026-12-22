import { SECTION_DEFAULTS } from "@/lib/home-sections";
import type { Course } from "@/lib/courses";

/**
 * Páginas de "clases de …": una por cada búsqueda que queremos ganar en Google
 * (clases de guitarra online, academia virtual de piano, música para niños…).
 * Cada una tiene su propio título, texto y preguntas frecuentes, y muestra los cursos que le corresponden.
 */
export type Landing = {
  slug: string;
  /** Nombre corto para menús y enlaces. */
  name: string;
  /** Categoría de los cursos que se muestran; si no hay, se buscan por palabras. */
  category?: string;
  words?: string[];
  /** Título de la pestaña y de Google (máx. ~60 caracteres). */
  metaTitle: string;
  /** Descripción que sale bajo el título en Google (máx. ~155 caracteres). */
  metaDescription: string;
  eyebrow: string;
  h1: string;
  /** Frase corta sobre el titular; si falta, se usa el eyebrow. */
  hook?: string;
  intro: string;
  photo: string;
  learnTitle: string;
  learn: { title: string; body: string }[];
  coursesTitle: string;
  emptyText: string;
  faqs: { q: string; a: string }[];
};

const photo = (i: number) => SECTION_DEFAULTS.learn.cards[i].photo;

/** Respuesta común sobre las modalidades, para no repetirla distinta en cada página. */
const FORMATS_ANSWER =
  "Puedes elegir entre clases en vivo con tu maestro y tu grupo dentro de la plataforma, clases 1 a 1 en el horario que acuerdes, o cursos grabados para practicar a tu ritmo.";

export const LANDINGS: Landing[] = [
  {
    slug: "guitarra",
    name: "Guitarra",
    category: "guitar",
    metaTitle: "Clases de guitarra online en vivo y 1 a 1 | ADN Music",
    metaDescription:
      "Aprende a tocar guitarra online con maestros reales: acordes, ritmo y canciones desde cero. Clases en vivo, grupales o 1 a 1, en ADN Music.",
    eyebrow: "Clases de guitarra online",
    h1: "Clases de guitarra online en vivo.",
    hook: "Aprende a tocar desde tu casa",
    intro:
      "Clases de guitarra online con maestros que te acompañan paso a paso: tus primeros acordes, el ritmo con la mano derecha y canciones completas, a tu ritmo y sin salir de casa.",
    photo: photo(3),
    learnTitle: "Lo que vas a aprender en guitarra",
    learn: [
      { title: "Postura y afinación", body: "Cómo sostener la guitarra, afinarla y tocar sin tensión ni dolor." },
      { title: "Acordes esenciales", body: "Los acordes que más se usan y cómo cambiar entre ellos con fluidez." },
      { title: "Ritmo y rasgueo", body: "Patrones de ritmo para acompañar canciones de distintos estilos." },
      { title: "Tu repertorio", body: "Canciones completas para practicar lo aprendido y tocar con otros." },
    ],
    coursesTitle: "Cursos de guitarra",
    emptyText: "Estamos preparando los grupos de guitarra. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Puedo aprender guitarra online desde cero?", a: "Sí. Empiezas por la postura, la afinación y los primeros acordes, y tu maestro te va guiando según tu avance. No necesitas saber música antes." },
      { q: "¿Necesito tener mi propia guitarra?", a: "Sí, para practicar entre clases necesitas tu instrumento. Si todavía no tienes guitarra, escríbenos y te orientamos sobre qué tipo te conviene para empezar." },
      { q: "¿Cómo son las clases de guitarra online?", a: FORMATS_ANSWER },
      { q: "¿Cuánto tiempo debo practicar?", a: "Lo que más ayuda es la constancia: ratos cortos casi todos los días rinden más que una sesión larga a la semana. Tu maestro te dice qué practicar en cada etapa." },
    ],
  },
  {
    slug: "piano",
    name: "Piano",
    category: "piano",
    metaTitle: "Clases de piano online en vivo y 1 a 1 | ADN Music",
    metaDescription:
      "Aprende piano online con maestros reales: lectura, técnica y acompañamiento desde cero. Clases en vivo, grupales o 1 a 1, en ADN Music.",
    eyebrow: "Clases de piano online",
    h1: "Clases de piano online en vivo.",
    hook: "Aprende a tocar a tu ritmo",
    intro:
      "Clases de piano y teclado online para empezar desde cero o retomar lo que dejaste: técnica de manos, lectura y acompañamiento de canciones, con un maestro que te corrige y te guía.",
    photo: photo(2),
    learnTitle: "Lo que vas a aprender en piano",
    learn: [
      { title: "Técnica de manos", body: "Posición, digitación e independencia entre la mano derecha y la izquierda." },
      { title: "Lectura en el teclado", body: "Ubicar las notas y leer partituras sencillas mientras tocas." },
      { title: "Acordes y acompañamiento", body: "Armar acordes para acompañar canciones y a otros cantantes." },
      { title: "Piezas y canciones", body: "Repertorio para aplicar cada tema y ganar seguridad." },
    ],
    coursesTitle: "Cursos de piano",
    emptyText: "Estamos preparando los grupos de piano. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Puedo aprender piano online sin saber nada de música?", a: "Sí. Arrancas con la posición de las manos y las notas del teclado, y avanzas a lectura y acordes con tu maestro." },
      { q: "¿Sirve un teclado o necesito un piano?", a: "Para empezar sirve un teclado. Si vas a comprar uno, escríbenos y te orientamos sobre qué características buscar." },
      { q: "¿Cómo son las clases de piano online?", a: FORMATS_ANSWER },
      { q: "¿Voy a aprender a leer partituras?", a: "Sí, la lectura hace parte del proceso. Si quieres reforzarla, también tenemos clases de partituras y teoría musical." },
    ],
  },
  {
    slug: "canto",
    name: "Canto",
    category: "voice",
    metaTitle: "Clases de canto online en vivo y 1 a 1 | ADN Music",
    metaDescription:
      "Aprende a cantar online con maestros reales: respiración, afinación y cuidado de la voz desde cero. Clases en vivo, grupales o 1 a 1.",
    eyebrow: "Clases de canto online",
    h1: "Clases de canto online en vivo.",
    hook: "Aprende a cantar y encuentra tu voz",
    intro:
      "Clases de canto online para cantar con más seguridad: respiración, afinación, proyección y cuidado de la voz, con un maestro que te escucha y te corrige en cada clase.",
    photo: photo(0),
    learnTitle: "Lo que vas a aprender en canto",
    learn: [
      { title: "Respiración", body: "Cómo apoyar la voz para cantar frases largas sin cansarte." },
      { title: "Afinación y oído", body: "Ejercicios para cantar afinado y reconocer lo que escuchas." },
      { title: "Cuidado de la voz", body: "Calentamientos y hábitos para cantar sin forzar ni lastimarte." },
      { title: "Interpretación", body: "Llevar todo a canciones reales y cantar con confianza frente a otros." },
    ],
    coursesTitle: "Cursos de canto",
    emptyText: "Estamos preparando nuevos grupos de canto. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Se puede aprender a cantar online?", a: "Sí. En la clase tu maestro te escucha, te corrige y te deja ejercicios para practicar en casa. Lo importante es la práctica constante entre clases." },
      { q: "¿Necesito tener buena voz para empezar?", a: "No. Las clases son justamente para desarrollar tu voz: respiración, afinación y técnica se aprenden con práctica." },
      { q: "¿Cómo son las clases de canto online?", a: FORMATS_ANSWER },
      { q: "¿Qué necesito para tomar las clases?", a: "Un celular o computador con conexión a internet, audífonos si los tienes y un lugar tranquilo donde puedas cantar." },
    ],
  },
  {
    slug: "tecnica-vocal",
    name: "Técnica vocal",
    category: "vocal_technique",
    metaTitle: "Clases de técnica vocal online en vivo | ADN Music",
    metaDescription:
      "Mejora tu técnica vocal online con maestros reales: respiración, resonancia, afinación y resistencia para cantar sin forzar la voz.",
    eyebrow: "Técnica vocal online",
    h1: "Clases de técnica vocal online.",
    hook: "Canta con más control y menos esfuerzo",
    intro:
      "Clases de técnica vocal online para quienes ya cantan y quieren más control: respiración, resonancia, extensión y resistencia, para cantar mejor y cuidar la voz.",
    photo: photo(1),
    learnTitle: "Lo que vas a trabajar en técnica vocal",
    learn: [
      { title: "Apoyo y respiración", body: "Controlar el aire para sostener notas y frases con estabilidad." },
      { title: "Resonancia y proyección", body: "Hacer que tu voz suene más llena sin gritar ni forzar." },
      { title: "Extensión", body: "Pasar entre registros con suavidad y ganar notas con seguridad." },
      { title: "Resistencia y salud vocal", body: "Cantar por más tiempo sin fatiga y cuidar tu instrumento." },
    ],
    coursesTitle: "Cursos de técnica vocal",
    emptyText: "Estamos preparando nuevos grupos de técnica vocal. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Qué diferencia hay entre canto y técnica vocal?", a: "Las clases de canto te llevan a interpretar canciones. La técnica vocal se enfoca en cómo funciona tu voz: respiración, resonancia y extensión, para que cantes con más control." },
      { q: "¿Sirve si canto en un coro o en la iglesia?", a: "Sí. La técnica vocal te ayuda a cantar más tiempo sin cansarte, afinar mejor y cuidar tu voz en ensayos y presentaciones." },
      { q: "¿Cómo son las clases de técnica vocal online?", a: FORMATS_ANSWER },
    ],
  },
  {
    slug: "partituras",
    name: "Partituras",
    category: "sheet_music",
    metaTitle: "Aprende a leer partituras online | ADN Music",
    metaDescription:
      "Aprende a leer partituras online desde cero: notas, figuras, ritmo y compases, con maestros reales. Clases en vivo, 1 a 1 o cursos grabados.",
    eyebrow: "Lectura de partituras",
    h1: "Aprende a leer partituras sin miedo.",
    intro:
      "Clases online para leer música con seguridad: las notas en el pentagrama, las figuras y el ritmo, para que puedas aprender canciones nuevas por tu cuenta en cualquier instrumento o con tu voz.",
    photo: photo(4),
    learnTitle: "Lo que vas a aprender a leer",
    learn: [
      { title: "Notas y claves", body: "Ubicar las notas en el pentagrama en clave de sol y de fa." },
      { title: "Figuras y ritmo", body: "Leer duraciones, silencios y compases sin perderte." },
      { title: "Lectura cantada", body: "Entonar lo que lees para entender cómo suena antes de tocarlo." },
      { title: "Lectura aplicada", body: "Usar la partitura con tu instrumento o tu voz en canciones reales." },
    ],
    coursesTitle: "Cursos de partituras",
    emptyText: "Estamos preparando los grupos de lectura de partituras. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Es difícil aprender a leer partituras?", a: "Se aprende por partes: primero las notas, luego el ritmo y después las dos cosas juntas. Con práctica corta y frecuente avanzas más rápido de lo que crees." },
      { q: "¿Necesito tocar un instrumento?", a: "No es obligatorio. Puedes aprender a leer con tu voz y luego aplicarlo a cualquier instrumento." },
      { q: "¿Cómo son las clases de partituras online?", a: FORMATS_ANSWER },
    ],
  },
  {
    slug: "teoria-musical",
    name: "Teoría musical",
    category: "theory",
    metaTitle: "Clases de teoría musical online | ADN Music",
    metaDescription:
      "Aprende teoría musical online: escalas, intervalos, acordes y armonía explicados de forma clara y aplicada, con maestros reales de ADN Music.",
    eyebrow: "Teoría musical online",
    h1: "Entiende la música que tocas y cantas.",
    intro:
      "Clases de teoría musical online explicadas de forma práctica: escalas, intervalos, acordes y armonía, para que sepas por qué suena lo que suena y puedas crear y acompañar con criterio.",
    photo: photo(5),
    learnTitle: "Lo que vas a entender",
    learn: [
      { title: "Escalas e intervalos", body: "La base para construir melodías y reconocer distancias entre notas." },
      { title: "Acordes", body: "Cómo se forman los acordes y por qué unos suenan mejor juntos que otros." },
      { title: "Armonía", body: "Progresiones comunes para acompañar y entender canciones." },
      { title: "Oído musical", body: "Relacionar la teoría con lo que escuchas para sacar canciones." },
    ],
    coursesTitle: "Cursos de teoría musical",
    emptyText: "Estamos preparando los grupos de teoría musical. Escríbenos y te avisamos apenas abran, o empieza con clases 1 a 1.",
    faqs: [
      { q: "¿Para qué sirve la teoría musical?", a: "Te ayuda a entender lo que tocas o cantas, aprender canciones más rápido, acompañar a otros y comunicarte mejor con otros músicos." },
      { q: "¿Puedo estudiar teoría sin tocar un instrumento?", a: "Sí, aunque se aprovecha más si la aplicas con tu voz o un instrumento. Tu maestro te propone ejercicios prácticos." },
      { q: "¿Cómo son las clases de teoría musical online?", a: FORMATS_ANSWER },
    ],
  },
  {
    slug: "ninos",
    name: "Música para niños",
    words: ["niño", "niña", "infantil", "kids"],
    metaTitle: "Clases de música para niños online · Escuela de música virtual",
    metaDescription:
      "Clases de música online para niños: canto, instrumentos y lectura musical con maestros que enseñan con paciencia y de forma divertida. ADN Music.",
    eyebrow: "Escuela de música para niños",
    h1: "Clases de música para niños, desde casa.",
    intro:
      "Clases de música online pensadas para niños: canto, instrumentos y lectura musical, con maestros que enseñan con paciencia, juego y mucha práctica, para que tu hijo o hija disfrute aprendiendo.",
    photo: SECTION_DEFAULTS.programs.items[0].photo,
    learnTitle: "Lo que van a aprender",
    learn: [
      { title: "Ritmo y oído", body: "Juegos y ejercicios para sentir el pulso y reconocer sonidos." },
      { title: "Canto o instrumento", body: "Primeros pasos en la voz, el piano o la guitarra, según su interés." },
      { title: "Lectura musical", body: "Las notas y el ritmo explicados de forma sencilla y visual." },
      { title: "Hábito de práctica", body: "Rutinas cortas para avanzar con constancia y sin frustrarse." },
    ],
    coursesTitle: "Cursos para niños",
    emptyText: "Estamos armando los grupos para niños. Escríbenos con la edad de tu hijo o hija y te contamos qué opción le conviene.",
    faqs: [
      { q: "¿Desde qué edad pueden tomar clases?", a: "Depende del niño y del instrumento. Escríbenos con su edad y sus intereses, y te recomendamos el grupo o la modalidad que mejor le funcione." },
      { q: "¿Las clases online funcionan para niños?", a: "Sí, sobre todo con clases cortas, dinámicas y un adulto cerca al comienzo para ayudar con la conexión y acompañar la práctica." },
      { q: "¿Cómo son las clases de música para niños?", a: FORMATS_ANSWER },
      { q: "¿Qué instrumento es mejor para empezar?", a: "Canto, piano y guitarra son buenos puntos de partida. Lo más importante es que le guste; tu maestro te orienta según su edad." },
    ],
  },
];

export const getLanding = (slug: string) => LANDINGS.find((l) => l.slug === slug);

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Cursos que corresponden a una página: por categoría o, si no tiene, por palabras en el título o la descripción. */
export function coursesFor(landing: Landing, courses: Course[]) {
  if (landing.category) return courses.filter((c) => c.category === landing.category);
  const words = (landing.words ?? []).map(normalize);
  return courses.filter((c) => {
    const text = normalize(`${c.title} ${c.short_description ?? ""} ${c.description}`);
    return words.some((w) => text.includes(w));
  });
}

/** Preguntas de la página general de clases. */
export const HUB_FAQS = [
  { q: "¿Cómo aprender música online?", a: "Elige el área que más te llama (canto, piano, guitarra, partituras o teoría), define un horario fijo de práctica y apóyate en un maestro que te corrija. En ADN Music puedes hacerlo en vivo, 1 a 1 o con cursos grabados." },
  { q: "¿Qué instrumento es más fácil para empezar?", a: "El que más te motive. Canto, guitarra y piano son los puntos de partida más comunes, y en todos puedes empezar desde cero." },
  { q: "¿Qué necesito para tomar clases de música virtuales?", a: "Un celular o computador con internet, tu instrumento si vas a tocar uno, y un lugar tranquilo para practicar." },
  { q: "¿Cómo son las clases de ADN Music?", a: FORMATS_ANSWER },
];
