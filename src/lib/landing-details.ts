/**
 * Texto de fondo de las páginas de "clases de …": lo que la gente pregunta antes de inscribirse.
 * Es contenido educativo general. Los precios nunca van aquí: salen de los cursos publicados.
 */
export type LandingDetail = { title: string; body: string[]; list?: string[] };

export const LANDING_DETAILS: Record<string, { sections: LandingDetail[]; guides: string[]; faqs: { q: string; a: string }[] }> = {
  canto: {
    sections: [
      {
        title: "Cómo es una clase de canto online en vivo",
        body: [
          "Entras a tu aula desde el navegador, sin instalar nada. La clase empieza con un calentamiento corto para despertar la respiración y soltar la mandíbula, la lengua y el cuello. Después trabajas uno o dos ejercicios con un objetivo concreto, como sostener una frase sin quedarte sin aire o llegar afinado a una nota aguda.",
          "La segunda parte se dedica a una canción. Cantas un fragmento, tu maestro te escucha y te dice qué cambiar: dónde respirar, qué vocal abrir, en qué palabra bajar el volumen. Lo repites hasta sentir la diferencia. Al final te llevas una tarea clara para practicar en casa.",
        ],
      },
      {
        title: "Por dónde empiezas si nunca has cantado",
        body: [
          "No necesitas leer música ni haber cantado en público. Al comienzo se trabaja lo básico: respirar sin levantar los hombros, imitar notas y encontrar el tono en el que tu voz suena cómoda. Con eso ya puedes cantar una canción sencilla completa.",
          "Si ya cantas en un coro, en la iglesia o con una banda, el punto de partida cambia: se revisa cómo suenas hoy y se atacan los problemas que más se repiten.",
        ],
        list: [
          "Te quedas sin aire antes de terminar la frase.",
          "La voz se quiebra o se aprieta en las notas altas.",
          "Desafinas cuando cantas sin otra voz de apoyo.",
          "Terminas de cantar con la garganta cansada.",
        ],
      },
      {
        title: "Qué necesitas para cantar desde casa",
        body: [
          "Un celular o un computador con cámara, internet estable y un cuarto tranquilo. Los audífonos ayudan mucho: evitan que tu micrófono recoja la voz del maestro y te permiten oírte mejor. Ten agua cerca y canta de pie siempre que puedas.",
          "Entre clases rinde más practicar 15 minutos al día que dos horas el domingo. La voz depende de músculos pequeños que se cansan rápido y aprenden por repetición.",
        ],
      },
    ],
    guides: ["calentamiento-vocal", "respiracion-para-cantar", "tipos-de-voz"],
    faqs: [
      { q: "¿Cuánto tiempo se tarda en aprender a cantar?", a: "Depende de cuánto practiques y desde dónde empieces. Con práctica corta casi todos los días, lo primero que se nota es más control del aire y mejor afinación. Cantar con seguridad en público toma más tiempo, y hasta los profesionales siguen tomando clase." },
      { q: "¿A qué edad se puede empezar?", a: "La voz se puede trabajar a cualquier edad. En niños se evita forzar volumen o notas extremas, y en adolescentes se adapta el repertorio mientras la voz cambia. Los menores de edad estudian con la autorización de su acudiente." },
      { q: "¿Es mejor una clase 1 a 1 o grupal?", a: "En la clase 1 a 1 todo el tiempo es para tu voz y el horario se acuerda contigo. En la grupal aprendes también de escuchar a otros y pierdes el miedo a cantar frente a la gente. Si tienes un problema puntual o una audición cerca, la 1 a 1 va más directo." },
      { q: "¿Puedo cantar las canciones que me gustan?", a: "Sí. El repertorio se elige contigo. A veces tu maestro cambia el tono o propone empezar por una canción más cómoda para que la técnica se asiente primero." },
    ],
  },
  "tecnica-vocal": {
    sections: [
      {
        title: "Qué se trabaja en una clase de técnica vocal",
        body: [
          "La técnica vocal mira el instrumento antes que la canción. Se trabaja en cuatro frentes: cómo entra y sale el aire, cómo se juntan las cuerdas vocales, dónde resuena el sonido y cómo se articula el texto. Casi cualquier problema al cantar se explica por uno de esos cuatro.",
          "Tu maestro te escucha en ejercicios cortos (escalas, sirenas, vocales sostenidas) y te pide ajustes pequeños. Un buen ejercicio se siente fácil: si duele, raspa o te obliga a empujar, hay que cambiarlo.",
        ],
      },
      {
        title: "Para quién es",
        body: ["Es para personas que ya usan la voz y quieren que responda mejor. También sirve como base antes de entrar a repertorio."],
        list: [
          "Cantantes de coro, de iglesia o de banda que terminan roncos después de ensayar.",
          "Personas que quieren ganar notas agudas sin gritar.",
          "Quienes sienten un quiebre entre la voz de pecho y la voz de cabeza.",
          "Docentes, líderes y locutores que hablan muchas horas al día.",
        ],
      },
      {
        title: "Cómo se nota el avance",
        body: [
          "La técnica se mide con cosas concretas: cuántos segundos sostienes una nota estable, qué tan parejo suena el paso entre registros, cuánto aguantas un ensayo sin fatiga. Grabarte una vez al mes con el mismo ejercicio y la misma canción es la forma más honesta de comparar.",
          "Si tienes ronquera que dura más de dos semanas, dolor al hablar o pierdes la voz seguido, primero visita a un otorrinolaringólogo. Una clase de canto no reemplaza una revisión médica.",
        ],
      },
    ],
    guides: ["ejercicios-de-tecnica-vocal", "respiracion-para-cantar", "calentamiento-vocal"],
    faqs: [
      { q: "¿Cuántas veces a la semana debo practicar técnica vocal?", a: "Entre cuatro y seis días a la semana, en sesiones de 10 a 20 minutos. Conviene dejar al menos un día de descanso y parar si la voz se siente cansada." },
      { q: "¿Puedo ganar notas más agudas?", a: "Casi todas las personas pueden ampliar su rango un poco y, sobre todo, usar con comodidad notas que ya tienen y hoy les cuestan. Se logra con coordinación, no con fuerza." },
      { q: "¿La técnica vocal se puede trabajar por internet?", a: "Sí. El maestro puede oír afinación, respiración, tensión y articulación por video. Lo que no se puede es cantar los dos exactamente al mismo tiempo, por el pequeño retraso de internet: se trabaja por turnos y tú pones la pista en tu lado." },
      { q: "¿Necesito saber leer partituras?", a: "No. Los ejercicios se aprenden de oído. Si más adelante quieres leer, tenemos clases de partituras." },
    ],
  },
  piano: {
    sections: [
      {
        title: "Cómo es una clase de piano online en vivo",
        body: [
          "Pones el celular o el computador de lado, de modo que se vean tus manos y el teclado. Tu maestro toca un ejemplo, tú lo repites y él o ella corrige la posición, la digitación o el ritmo en ese momento.",
          "Una clase suele tener tres partes: un ejercicio de dedos, una pieza o canción en proceso y un momento de lectura o acordes. Sales con compases concretos para practicar, no con la canción entera.",
        ],
      },
      {
        title: "Qué aprendes al comienzo",
        body: ["El orden cambia con cada persona, pero este es un recorrido habitual para quien arranca desde cero:"],
        list: [
          "Ubicar las notas con los grupos de dos y tres teclas negras.",
          "Tocar una melodía con la mano derecha y los cinco dedos.",
          "Agregar notas largas con la mano izquierda.",
          "Formar los acordes de do, fa y sol, y cambiar entre ellos sin parar.",
          "Acompañar una canción completa con acordes sencillos.",
        ],
      },
      {
        title: "Piano, teclado o piano digital",
        body: [
          "Para empezar sirve un teclado de 61 teclas. Si vas a comprar, busca que las teclas respondan a la fuerza con que las tocas (se llama sensibilidad al toque) y que tenga entrada para pedal. Para seguir varios años, lo más cómodo es un piano digital de 88 teclas con peso, que se siente parecido a uno acústico.",
          "Cuida la altura del asiento: los antebrazos quedan casi paralelos al piso y los hombros sueltos. Es el ajuste más barato y evita muchos dolores.",
        ],
      },
    ],
    guides: [],
    faqs: [
      { q: "¿Cuánto se tarda en aprender piano?", a: "Una canción sencilla con las dos manos puede salir en semanas o en unos meses, según la práctica. Leer con soltura y tocar piezas intermedias es un trabajo de años. Lo que más acelera el avance es practicar un poco casi todos los días." },
      { q: "¿Soy muy mayor para empezar?", a: "No. Los adultos suelen entender rápido la teoría y organizar mejor su práctica. Lo que toma tiempo es la coordinación de las manos, y esa se entrena a cualquier edad." },
      { q: "¿Puedo aprender por acordes sin leer partituras?", a: "Sí. Acompañar canciones con acordes es una forma válida de empezar. Leer te abre más repertorio, así que muchas personas combinan las dos cosas." },
      { q: "¿Es mejor empezar con clases 1 a 1 o grupales?", a: "En piano la corrección de manos es muy personal, por eso la 1 a 1 ayuda mucho al comienzo. La grupal funciona bien para lectura, ritmo y teoría, y para no practicar solo." },
    ],
  },
  guitarra: {
    sections: [
      {
        title: "Cómo es una clase de guitarra online en vivo",
        body: [
          "Ubicas la cámara para que se vean las dos manos. Empiezas afinando, sigue un ejercicio de cambio de acordes o de ritmo, y luego lo aplicas en una canción. Tu maestro ve qué dedo está apagando una cuerda o por qué se corta el ritmo, y lo corrige ahí mismo.",
          "Como internet tiene un pequeño retraso, no se toca al mismo tiempo: se toca por turnos o con una pista en tu lado. Para practicar entre clases eso incluso ayuda, porque aprendes a llevar el tiempo sin apoyarte en otra persona.",
        ],
      },
      {
        title: "Qué aprendes primero",
        body: ["Con pocos acordes ya se puede acompañar mucha música. Un comienzo típico se ve así:"],
        list: [
          "Afinar con una aplicación y reconocer las seis cuerdas al aire.",
          "Los acordes de mi menor, sol, do y re.",
          "Un rasgueo parejo hacia abajo, y después abajo y arriba.",
          "Cambiar de acorde sin detener la mano derecha.",
          "La primera canción completa, aunque sea lenta.",
        ],
      },
      {
        title: "Acústica, clásica o eléctrica",
        body: [
          "La guitarra clásica tiene cuerdas de nailon, más suaves para los dedos, y un mástil ancho. La acústica usa cuerdas de acero: suena más brillante, sirve para acompañar canciones y al comienzo incomoda un poco más. La eléctrica suele ser la más fácil de presionar, pero necesita amplificador o audífonos.",
          "Elige según la música que quieres tocar. Lo importante es que esté bien calibrada: con las cuerdas muy altas, cualquiera termina pensando que no sirve para esto.",
        ],
      },
    ],
    guides: [],
    faqs: [
      { q: "¿Es normal que duelan los dedos?", a: "Sí, las primeras semanas las yemas se sienten sensibles hasta que la piel se endurece. Practica en ratos cortos y descansa. El dolor en la muñeca o el antebrazo no es normal: suele venir de la postura y se corrige en clase." },
      { q: "¿Cuánto tiempo tarda una persona en aprender a tocar guitarra?", a: "Con práctica casi diaria, muchas personas acompañan canciones sencillas en unos meses. Los acordes con cejilla y los ritmos más complejos toman más. No es una promesa: manda la constancia." },
      { q: "¿Puedo aprender si soy zurdo?", a: "Sí. Puedes usar una guitarra para zurdos o aprender como diestro. Cuéntaselo a tu maestro antes de comprar el instrumento, porque después es difícil cambiar." },
      { q: "¿Guitarra en vivo o cursos en video?", a: "Un video te muestra qué hacer, pero no ve tus manos. En vivo te corrigen antes de que un error se vuelva costumbre. Los videos sirven como apoyo para repasar." },
    ],
  },
};
