/**
 * Guías gratuitas sobre la voz (/guias). Contenido educativo general: sin promesas, precios ni citas inventadas.
 * Si un maestro las revisa y quiere firmarlas, se agrega su nombre aquí.
 */
export type GuideBlock =
  | { kind: "text"; title: string; body: string[] }
  | { kind: "steps"; title: string; intro?: string; steps: { name: string; how: string }[] }
  | { kind: "table"; title: string; intro?: string; head: string[]; rows: string[][] };

export type Guide = {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  /** Respuesta corta, arriba de todo: es lo que Google y las IA suelen citar. */
  answer: string;
  minutes: number;
  blocks: GuideBlock[];
  faqs: { q: string; a: string }[];
  /** Páginas de clases relacionadas (slug de LANDINGS). */
  classes: string[];
};

export const GUIDES_UPDATED = "2026-12-22";

export const GUIDES: Guide[] = [
  {
    slug: "calentamiento-vocal",
    title: "Calentamiento vocal en 10 minutos",
    metaTitle: "Calentamiento vocal: rutina de 10 minutos para cantar",
    metaDescription: "Rutina de calentamiento vocal paso a paso: cuerpo, respiración, vibración de labios, sirenas y vocales. 10 minutos antes de cantar, sin forzar la voz.",
    answer:
      "Para calentar la voz en 10 minutos, suelta cuello y hombros, respira bajo y profundo, haz vibración de labios en notas cómodas, sigue con sirenas suaves y termina con vocales en escalas cortas. Empieza siempre por el centro de tu voz y deja los agudos para el final.",
    minutes: 4,
    blocks: [
      {
        kind: "steps",
        title: "La rutina, paso a paso",
        intro: "Hazla de pie y a volumen medio. Si algo raspa o duele, baja el tono o el volumen; si sigue doliendo, para.",
        steps: [
          { name: "Suelta el cuerpo (1 minuto)", how: "Rueda los hombros hacia atrás, inclina la cabeza a cada lado y masajea la mandíbula con la boca entreabierta. Bosteza una o dos veces." },
          { name: "Respira bajo (2 minutos)", how: "Toma aire por la nariz sintiendo que se abren las costillas y la barriga, no los hombros. Suelta con una «s» larga y pareja. Repite cinco veces." },
          { name: "Vibra los labios (2 minutos)", how: "Haz sonar los labios como un motor mientras subes y bajas cinco notas cómodas. Si no te sale, apoya dos dedos en las mejillas o usa la lengua en «rrr»." },
          { name: "Haz sirenas (2 minutos)", how: "Con «u» o con la boca cerrada en «m», desliza la voz de una nota grave a una aguda y de vuelta, sin escalones. Suave, como una sirena lejana." },
          { name: "Canta vocales (3 minutos)", how: "Canta «mi, me, ma, mo, mu» en una sola nota y ve subiendo de a medio tono. Cuando se sienta fácil, prueba el primer verso de tu canción." },
        ],
      },
      {
        kind: "text",
        title: "Por qué calentar cambia cómo cantas",
        body: [
          "Las cuerdas vocales son tejido vivo que choca cientos de veces por segundo cuando cantas. Al empezar suave, el aire y la voz se coordinan antes de que les pidas notas difíciles.",
          "También es un diagnóstico. Si un día la vibración de labios se corta en una zona donde nunca se corta, tu voz está cansada y conviene un ensayo más corto.",
        ],
      },
      {
        kind: "table",
        title: "Cuánto calentar según lo que vas a hacer",
        head: ["Situación", "Tiempo", "En qué enfocarte"],
        rows: [
          ["Práctica diaria en casa", "5 a 10 minutos", "Respiración y vibración de labios"],
          ["Ensayo de coro", "10 minutos", "Vocales y afinación en grupo"],
          ["Presentación", "15 minutos, en dos tandas", "Rutina completa y un verso de la primera canción"],
          ["Voz cansada", "5 minutos muy suaves", "Solo «m» y labios; si no mejora, descansa"],
        ],
      },
      {
        kind: "text",
        title: "Después de cantar",
        body: ["Dedica dos minutos a bajar: vibración de labios descendente y «m» en notas graves. Evita gritar o hablar fuerte justo después del ensayo, que es cuando la voz está más cargada."],
      },
    ],
    faqs: [
      { q: "¿Puedo calentar en el carro o caminando?", a: "Sí, la vibración de labios y las sirenas con «m» funcionan en cualquier parte. Los ejercicios de respiración salen mejor de pie y quieto." },
      { q: "¿Sirve tomar miel o té antes de cantar?", a: "Pueden aliviar la garganta, pero no tocan las cuerdas vocales y no reemplazan el calentamiento. Lo que más ayuda es tomar agua durante todo el día." },
      { q: "¿Qué pasa si canto sin calentar?", a: "Por una canción tranquila, normalmente nada. El problema aparece al exigir volumen o agudos en frío: la voz compensa con tensión y se cansa antes." },
    ],
    classes: ["canto", "tecnica-vocal"],
  },
  {
    slug: "respiracion-para-cantar",
    title: "Cómo respirar para cantar sin quedarte sin aire",
    metaTitle: "Cómo respirar para cantar: técnica y 4 ejercicios",
    metaDescription: "Aprende a respirar para cantar: qué es la respiración diafragmática, qué es el apoyo y cuatro ejercicios para sostener frases largas sin levantar los hombros.",
    answer:
      "Para cantar se respira bajo: las costillas y el abdomen se abren y los hombros se quedan quietos. Después el aire se suelta despacio, sin dejar que las costillas se cierren de golpe. A ese control de la salida se le llama apoyo, y es lo que permite sostener frases largas.",
    minutes: 4,
    blocks: [
      {
        kind: "text",
        title: "Qué hace el diafragma",
        body: [
          "El diafragma es un músculo en forma de cúpula debajo de los pulmones. Al inhalar baja, y por eso la barriga sale un poco: no entra aire ahí, solo se le hace espacio. Es difícil sentirlo directamente, pero sí puedes sentir las costillas abriéndose hacia los lados.",
          "Quedarse sin aire casi nunca es falta de pulmones. Lo más común es soltar demasiado aire en las primeras palabras de la frase.",
        ],
      },
      {
        kind: "steps",
        title: "Cuatro ejercicios para practicar",
        intro: "Cinco minutos al día bastan. Si te mareas, siéntate y respira normal.",
        steps: [
          { name: "Acostado con un libro", how: "Acuéstate boca arriba con un libro en el abdomen. Inhala para que suba y exhala para que baje despacio. Es la forma más fácil de reconocer la respiración baja." },
          { name: "La «s» medida", how: "Inhala en cuatro tiempos y suelta con «s» pareja. Anota los segundos. Importa más que el sonido no tiemble ni se apague que durar mucho." },
          { name: "Manos en las costillas", how: "Pon las manos a los lados del torso. Inhala sintiendo que se separan y canta una nota cómoda tratando de que tarden en volver." },
          { name: "La frase en una sola respiración", how: "Elige un verso. Dilo hablado, luego en una sola nota y luego con su melodía, siempre con una sola respiración. Marca dónde te conviene tomar aire." },
        ],
      },
      {
        kind: "table",
        title: "Errores comunes y cómo corregirlos",
        head: ["Lo que pasa", "Por qué", "Qué probar"],
        rows: [
          ["Los hombros suben al inhalar", "Respiración alta y corta", "Practicar frente al espejo o acostado"],
          ["Te quedas sin aire a mitad de frase", "Sale mucho aire al principio", "Empezar la frase más suave"],
          ["Se oye mucho la inhalación", "La garganta está cerrada", "Inhalar con forma de «o»"],
          ["Tensión en el abdomen", "Empujas en vez de sostener", "Volver a la «s» larga y pareja"],
        ],
      },
    ],
    faqs: [
      { q: "¿Se respira por la nariz o por la boca al cantar?", a: "Por la nariz cuando hay tiempo, porque el aire entra más húmedo y tranquilo. Entre frases rápidas se respira por la boca, en silencio y sin levantar los hombros." },
      { q: "¿Qué es el apoyo en el canto?", a: "Es la sensación de que el torso sostiene la salida del aire. Las costillas se mantienen abiertas mientras cantas, y así la garganta no tiene que frenar el aire." },
      { q: "¿Cuánto tarda en volverse natural?", a: "Con práctica diaria corta suele empezar a salir sola en unas semanas, primero en ejercicios y después en canciones." },
    ],
    classes: ["tecnica-vocal", "canto"],
  },
  {
    slug: "tipos-de-voz",
    title: "Tipos de voz: cómo saber cuál es la tuya",
    metaTitle: "Tipos de voz: cuáles son y cómo saber cuál es la tuya",
    metaDescription: "Soprano, mezzosoprano, contralto, tenor, barítono y bajo: rangos aproximados, diferencia entre rango y tesitura, y cómo descubrir tu tipo de voz.",
    answer:
      "Hay seis tipos de voz principales: soprano, mezzosoprano y contralto, por lo general en mujeres, y tenor, barítono y bajo, por lo general en hombres. Tu tipo depende menos de la nota más alta que alcanzas y más de la zona donde cantas cómodo por mucho rato, que se llama tesitura.",
    minutes: 5,
    blocks: [
      {
        kind: "table",
        title: "Los seis tipos de voz y su rango aproximado",
        intro: "Do4 es el do central del piano. Los límites cambian según el autor y la persona: úsalos como referencia.",
        head: ["Tipo de voz", "Rango aproximado", "Cómo suele sonar"],
        rows: [
          ["Soprano", "Do4 a Do6", "Aguda y brillante"],
          ["Mezzosoprano", "La3 a La5", "Intermedia, con cuerpo en el centro"],
          ["Contralto", "Fa3 a Fa5", "Grave y oscura; es poco común"],
          ["Tenor", "Do3 a Do5", "La más aguda de las voces masculinas habituales"],
          ["Barítono", "Sol2 a Sol4", "Intermedia; muy frecuente en hombres"],
          ["Bajo", "Mi2 a Mi4", "Grave y profunda"],
        ],
      },
      {
        kind: "text",
        title: "Rango y tesitura no son lo mismo",
        body: [
          "El rango va de la nota más grave a la más aguda que logras emitir. La tesitura es la parte de ese rango donde suenas bien y no te cansas. Dos personas pueden llegar a la misma nota aguda y tener voces distintas: una la canta tranquila y la otra solo la toca un segundo.",
          "También cuentan el timbre (el color de la voz) y los pasajes, que son las zonas donde la voz cambia de registro.",
        ],
      },
      {
        kind: "steps",
        title: "Cómo encontrar tu tipo de voz",
        intro: "Necesitas un piano, un teclado o una aplicación de piano en el celular. Hazlo descansado y después de calentar.",
        steps: [
          { name: "Busca tu nota más grave", how: "Desde una nota cómoda baja de a una tecla con la vocal «a». Anota la última que suena clara, no la que suena a susurro." },
          { name: "Busca tu nota más aguda", how: "Sube igual, con «u» o con vibración de labios. Anota la última que sale sin apretar." },
          { name: "Marca tu zona cómoda", how: "Canta un verso en varios tonos y quédate con el que podrías repetir diez veces sin cansarte." },
          { name: "Compara con la tabla", how: "Usa la zona cómoda antes que los extremos. Si quedas entre dos tipos, es normal: muchas voces lo están." },
        ],
      },
      {
        kind: "text",
        title: "¿Importa saberlo si canto música popular?",
        body: [
          "Menos de lo que parece. La clasificación viene del canto lírico y de los coros, donde cada voz tiene una parte asignada. En pop, música cristiana, balada o ranchera, lo útil es conocer tu zona cómoda para elegir el tono: subir o bajar una canción dos tonos puede ser la diferencia entre sufrirla y disfrutarla.",
          "La voz además cambia con la edad y el entrenamiento, así que no te encierres pronto en una etiqueta.",
        ],
      },
    ],
    faqs: [
      { q: "¿Cuáles son los tipos de voz menos comunes?", a: "Las contraltos y los bajos profundos suelen considerarse los menos frecuentes. Muchas voces quedan en las categorías intermedias: mezzosoprano y barítono." },
      { q: "¿Puede cambiar mi tipo de voz?", a: "Cambia durante la adolescencia y puede oscurecerse un poco con los años. El entrenamiento amplía el rango y la comodidad, pero no convierte a un bajo en tenor." },
      { q: "¿Qué es un contratenor?", a: "Un hombre que canta en una zona parecida a la de mezzosoprano o contralto, usando sobre todo el falsete o la voz de cabeza reforzada." },
    ],
    classes: ["canto", "tecnica-vocal"],
  },
  {
    slug: "ejercicios-de-tecnica-vocal",
    title: "Ejercicios de técnica vocal para practicar en casa",
    metaTitle: "7 ejercicios de técnica vocal para practicar en casa",
    metaDescription: "Siete ejercicios de técnica vocal para respiración, afinación, resonancia, registros y dicción, con un plan semanal de 15 minutos al día.",
    answer:
      "Los ejercicios de técnica vocal más útiles para practicar por tu cuenta son la «s» larga para el aire, la vibración de labios para coordinar, la «m» para la resonancia, las sirenas para unir registros, las escalas de cinco notas para afinar, el staccato para la precisión y los trabalenguas cantados para la dicción. Con 15 minutos al día basta para empezar.",
    minutes: 5,
    blocks: [
      {
        kind: "steps",
        title: "Siete ejercicios y para qué sirve cada uno",
        intro: "Calienta antes. Trabaja a volumen medio y descansa unos segundos entre uno y otro.",
        steps: [
          { name: "«S» larga: control del aire", how: "Inhala bajo y suelta una «s» pareja. Tres repeticiones. Busca que el sonido sea igual de principio a fin." },
          { name: "Vibración de labios: coordinación", how: "Sube y baja cinco notas haciendo vibrar los labios. Si se cortan, falta aire continuo o sobra fuerza." },
          { name: "«M» con la boca cerrada: resonancia", how: "Canta una nota cómoda en «m» hasta sentir cosquilleo en los labios y la nariz. Ábrela a «ma» sin perder esa sensación." },
          { name: "Sirenas en «u»: unión de registros", how: "Desliza de grave a agudo pasando despacio por la zona donde la voz quiere quebrarse. Más suave en ese punto, no más fuerte." },
          { name: "Escala de cinco notas: afinación", how: "Canta do, re, mi, fa, sol y regresa, comprobando con un teclado. Grábate: el oído se entrena escuchándose." },
          { name: "Staccato en «ja»: precisión", how: "Notas cortas y separadas, con un impulso pequeño del abdomen. Ayuda a atacar la nota exacta sin deslizarte." },
          { name: "Trabalenguas en una nota: dicción", how: "Canta «tres tristes tigres» en una sola nota, lento y claro. Sube la velocidad solo si se entiende cada sílaba." },
        ],
      },
      {
        kind: "table",
        title: "Un plan semanal de 15 minutos",
        intro: "Siempre 5 minutos de calentamiento y 10 del tema del día.",
        head: ["Día", "Tema", "Ejercicios"],
        rows: [
          ["Lunes", "Aire", "«S» larga y frases en una respiración"],
          ["Martes", "Registros", "Vibración de labios y sirenas"],
          ["Miércoles", "Afinación", "Escala de cinco notas con teclado"],
          ["Jueves", "Resonancia y dicción", "«M» a «ma» y trabalenguas"],
          ["Viernes", "Precisión", "Staccato y un verso difícil"],
          ["Sábado", "Repertorio", "Una canción completa, grabada"],
          ["Domingo", "Descanso", "Nada, o solo escuchar tu grabación"],
        ],
      },
      {
        kind: "text",
        title: "Señales de que debes parar",
        body: [
          "Dolor, picazón, tos después de cierto ejercicio o una ronquera que aparece al terminar. La técnica bien hecha cansa poco y no duele.",
          "Si la ronquera dura más de dos semanas, consulta a un otorrinolaringólogo antes de seguir practicando.",
        ],
      },
    ],
    faqs: [
      { q: "¿Se puede aprender técnica vocal solo?", a: "Puedes avanzar en aire, afinación y dicción. Lo difícil sin ayuda es notar la tensión: uno se acostumbra a su propio sonido. Una clase de vez en cuando sirve para corregir lo que no alcanzas a oír." },
      { q: "¿Cuánto tiempo debo practicar al día?", a: "De 10 a 20 minutos para empezar. Es mejor parar con la voz fresca que terminar cansado." },
      { q: "¿Puedo practicar con gripa?", a: "Con tos o ronquera, no. Descansa, hidrátate y vuelve con ejercicios suaves cuando hablar se sienta normal." },
    ],
    classes: ["tecnica-vocal", "canto"],
  },
];

export const getGuide = (slug: string) => GUIDES.find((g) => g.slug === slug);
