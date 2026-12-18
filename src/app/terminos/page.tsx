import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc, type LegalSection } from "@/components/legal/legal-doc";
import { BUSINESS, orPending } from "@/lib/business";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Condiciones de uso de ADN Music: cuentas, pagos, suscripciones, retracto, reembolsos y clases en vivo.",
};

const b = BUSINESS;
const contact = (
  <>
    al correo <strong>{orPending(b.email, "correo de contacto")}</strong>
    {b.whatsapp ? <> o por WhatsApp al <strong>+{b.whatsapp}</strong></> : null}
  </>
);

const sections: LegalSection[] = [
  {
    id: "quienes-somos",
    title: "Quiénes somos",
    body: (
      <>
        <p>
          ADN Music es una academia de música en línea operada por <strong>{orPending(b.holder, "nombre del titular")}</strong>, identificado con{" "}
          <strong>{orPending(b.holderId, "cédula o NIT")}</strong>, con domicilio en {orPending(b.address, "dirección")},{" "}
          {orPending(b.city, "ciudad")}, Colombia (en adelante, «ADN Music», «nosotros»).
        </p>
        <p>Puedes contactarnos {contact}. Estos datos se publican en cumplimiento del artículo 50 de la Ley 1480 de 2011.</p>
      </>
    ),
  },
  {
    id: "aceptacion",
    title: "Aceptación de estos términos",
    body: (
      <>
        <p>
          Al crear una cuenta, marcar la casilla de aceptación o comprar un curso, aceptas estos términos y la{" "}
          <Link href="/privacidad" className="font-bold text-brand hover:underline">Política de privacidad</Link>. Esa aceptación electrónica tiene la
          misma validez que una firma, según la Ley 527 de 1999.
        </p>
        <p>Si no estás de acuerdo con alguna parte, no uses la plataforma. Guardamos registro de la fecha en que aceptaste y de la versión aceptada.</p>
      </>
    ),
  },
  {
    id: "menores",
    title: "Edad y estudiantes menores de edad",
    body: (
      <>
        <p>Para crear una cuenta y pagar debes ser mayor de 18 años.</p>
        <p>
          Los menores de edad pueden estudiar en ADN Music solo con una cuenta creada o autorizada por su padre, madre o representante legal, quien
          acepta estos términos en su nombre, responde por los pagos y por el uso de la cuenta, y acompaña las clases en vivo cuando el menor tenga menos
          de 14 años.
        </p>
      </>
    ),
  },
  {
    id: "cuenta",
    title: "Tu cuenta",
    body: (
      <ul>
        <li>Debes dar información verdadera y mantenerla actualizada.</li>
        <li>
          La cuenta es <strong>personal e intransferible</strong>. No puedes compartir tu usuario ni tu contraseña, ni permitir que otras personas vean
          los cursos o entren a las clases con tu cuenta.
        </li>
        <li>Eres responsable de lo que se haga con tu cuenta. Si crees que alguien más la está usando, avísanos de inmediato.</li>
        <li>Podemos pedirte que verifiques tu identidad cuando detectemos un uso irregular.</li>
      </ul>
    ),
  },
  {
    id: "servicios",
    title: "Qué ofrecemos",
    body: (
      <>
        <p>Según lo que compres, ADN Music te da acceso a:</p>
        <ul>
          <li><strong>Cursos grabados:</strong> lecciones en video y material que puedes ver a tu ritmo.</li>
          <li><strong>Clases en vivo grupales:</strong> sesiones en horarios publicados, con un maestro y otros estudiantes.</li>
          <li><strong>Clases personalizadas (1 a 1):</strong> sesiones individuales que se agendan con el maestro.</li>
          <li><strong>Programas especiales:</strong> con las condiciones que se publiquen en cada uno.</li>
        </ul>
        <p>
          La página de cada curso indica su contenido, duración, modalidad, nivel, precio y si da acceso a certificado. Esa información hace parte de
          estos términos.
        </p>
        <p>
          <strong>Nuestro compromiso es de medio, no de resultado.</strong> Ponemos maestros, contenido y acompañamiento de calidad, pero el avance musical
          depende de tu práctica, constancia y asistencia. No garantizamos un nivel, un resultado artístico ni una salida laboral específica.
        </p>
      </>
    ),
  },
  {
    id: "precios",
    title: "Precios y pagos",
    body: (
      <ul>
        <li>Los precios se muestran en pesos colombianos (COP), salvo que se indique otra moneda, e incluyen los impuestos que apliquen.</li>
        <li>
          Los pagos se procesan a través de pasarelas de pago autorizadas o por los medios que te indiquemos (por ejemplo, transferencia o Nequi).{" "}
          <strong>ADN Music no recibe ni guarda los datos de tu tarjeta.</strong>
        </li>
        <li>El acceso a un curso pago se activa cuando el pago queda confirmado.</li>
        <li>Podemos cambiar los precios en cualquier momento. El cambio no afecta lo que ya pagaste.</li>
        <li>Los códigos de descuento tienen las condiciones y la vigencia que se indiquen al publicarlos, y no se pueden cambiar por dinero.</li>
      </ul>
    ),
  },
  {
    id: "suscripciones",
    title: "Suscripciones y pagos recurrentes",
    body: (
      <>
        <p>Si compras un plan con pago periódico (mensual, trimestral o anual), aplican estas reglas:</p>
        <ul>
          <li>
            Antes de pagar te mostramos el valor, la frecuencia del cobro y la fecha de renovación. <strong>Solo renovamos automáticamente si lo aceptas de
            forma expresa al contratar.</strong>
          </li>
          <li>Te enviamos un aviso por correo antes de cada renovación, con el valor y la fecha del próximo cobro.</li>
          <li>
            <strong>Puedes cancelar en cualquier momento</strong>, sin penalidad y sin dar explicaciones, desde tu panel o escribiéndonos {contact}. La
            cancelación detiene los cobros siguientes; conservas el acceso hasta el final del periodo que ya pagaste.
          </li>
          <li>No hay cláusulas de permanencia mínima, salvo que se ofrezcan de forma expresa y separada a cambio de un beneficio que tú elijas.</li>
          <li>
            <strong>El acceso es lo que se paga, no el uso.</strong> Cada periodo pagado te da acceso a los cursos y clases del plan durante ese periodo,
            los uses o no. Por eso no reembolsamos periodos ya iniciados por falta de uso, salvo cuando la ley lo exija (sección de retracto y reversión).
          </li>
          <li>
            Para que no pagues por algo que no usas: si no entras a la plataforma durante 30 días seguidos te enviamos un recordatorio por correo, con el
            enlace para cancelar si ya no quieres continuar.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "retracto",
    title: "Derecho de retracto",
    body: (
      <>
        <p>
          Como la compra es en línea, tienes <strong>derecho de retracto</strong>: puedes desistir de la compra dentro de los{" "}
          <strong>cinco (5) días hábiles</strong> siguientes a la fecha del pago, según el artículo 47 de la Ley 1480 de 2011.
        </p>
        <ul>
          <li>Para usarlo, escríbenos {contact} indicando tu nombre, el correo de tu cuenta y el curso o plan.</li>
          <li>Te devolvemos la totalidad del dinero, sin descuentos, dentro de los treinta (30) días calendario siguientes a tu solicitud.</li>
          <li>
            <strong>Excepción:</strong> el retracto no aplica cuando el servicio ya empezó a prestarse con tu aceptación (art. 47, num. 1). Por eso, si
            dentro de esos cinco días ya viste lecciones de un curso grabado, descargaste material o asististe a una clase en vivo, aceptas que la
            prestación comenzó y el retracto ya no procede. Antes de que accedas al contenido te lo recordamos en pantalla.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "reversion",
    title: "Reversión del pago",
    body: (
      <>
        <p>
          Si pagaste con tarjeta, PSE u otro medio electrónico, puedes pedir la <strong>reversión del pago</strong> (art. 51 de la Ley 1480 de 2011 y
          Decreto 587 de 2016) cuando:
        </p>
        <ul>
          <li>fuiste víctima de fraude;</li>
          <li>la operación no fue solicitada por ti;</li>
          <li>el servicio no se te prestó; o</li>
          <li>el servicio no corresponde a lo ofrecido o es defectuoso.</li>
        </ul>
        <p>
          Debes presentar la queja ante nosotros y avisar al emisor del medio de pago dentro de los cinco (5) días hábiles siguientes a que conociste el
          problema. Si la reversión se pide sin causa real, podremos defender la transacción ante la entidad financiera con los registros de acceso y
          asistencia de tu cuenta.
        </p>
      </>
    ),
  },
  {
    id: "reembolsos",
    title: "Clases en vivo, reprogramaciones y reembolsos",
    body: (
      <ul>
        <li>
          <strong>Si ADN Music cancela una clase</strong> (por ejemplo, por ausencia del maestro), te ofrecemos reprogramarla o, si lo prefieres, la
          devolución proporcional del valor de esa clase.
        </li>
        <li>
          <strong>Si tú no puedes asistir</strong> a una clase personalizada, avísanos con al menos <strong>24 horas de anticipación</strong> y la
          reprogramamos sin costo. Si no avisas o lo haces con menos tiempo, la clase se considera dictada.
        </li>
        <li>
          En las clases grupales con horario publicado, la inasistencia no da derecho a reembolso ni a una clase de reposición. Cuando la clase quede
          grabada, tendrás acceso a la grabación.
        </li>
        <li>Si el maestro llega más de 15 minutos tarde, puedes pedir que la clase se reprograme completa.</li>
        <li>
          Las fallas de tu conexión a internet, tu dispositivo o tu micrófono no dan derecho a reembolso. Te recomendamos probar tu equipo antes de cada
          clase.
        </li>
        <li>
          Si una falla de nuestra plataforma te impide recibir una clase o ver un curso, te la reponemos o extendemos tu acceso por el tiempo afectado.
          Esta es nuestra garantía de calidad del servicio (art. 7 de la Ley 1480 de 2011).
        </li>
        <li>Los reembolsos que procedan se hacen por el mismo medio de pago, dentro de los 30 días calendario siguientes a la aprobación.</li>
      </ul>
    ),
  },
  {
    id: "acceso",
    title: "Duración del acceso",
    body: (
      <>
        <p>
          Cada curso indica cuánto tiempo tienes acceso. Si no lo indica, tienes acceso a los cursos grabados por doce (12) meses desde la compra. Las
          clases en vivo se deben tomar dentro de las fechas publicadas o de la vigencia del paquete comprado.
        </p>
        <p>
          Si un curso deja de ofrecerse, mantienes el acceso hasta el final del periodo que pagaste o te devolvemos la parte proporcional no usada.
        </p>
      </>
    ),
  },
  {
    id: "conducta",
    title: "Reglas de uso y convivencia",
    body: (
      <>
        <p>Al usar ADN Music te comprometes a no:</p>
        <ul>
          <li>grabar, descargar, copiar, vender o publicar las lecciones, las clases en vivo o el material sin autorización escrita;</li>
          <li>compartir tu cuenta o el acceso a los cursos con otras personas;</li>
          <li>acosar, insultar o discriminar a maestros u otros estudiantes, ni compartir contenido sexual, violento o ilegal;</li>
          <li>intentar entrar a cuentas ajenas, alterar la plataforma, saltarse los pagos o automatizar el acceso.</li>
        </ul>
        <p>
          Si incumples estas reglas podemos advertirte, suspender tu cuenta o cerrarla. Si el incumplimiento es grave (por ejemplo, redistribuir cursos
          o acosar a otra persona), el cierre puede ser inmediato y sin reembolso del periodo en curso, sin perjuicio de las acciones legales que
          correspondan.
        </p>
      </>
    ),
  },
  {
    id: "propiedad",
    title: "Propiedad intelectual",
    body: (
      <>
        <p>
          Los videos, textos, partituras, audios, ejercicios, marca, logotipos y diseño de ADN Music pertenecen a ADN Music o a sus maestros, y están
          protegidos por la Ley 23 de 1982 y la Decisión Andina 351 de 1993.
        </p>
        <p>
          Al comprar recibes una <strong>licencia personal, limitada, no exclusiva e intransferible</strong> para ver el contenido con fines de estudio
          durante la vigencia de tu acceso. No adquieres la propiedad del contenido.
        </p>
      </>
    ),
  },
  {
    id: "grabaciones",
    title: "Grabación de clases en vivo",
    body: (
      <>
        <p>
          Algunas clases en vivo se graban para que los estudiantes puedan repasarlas y para control de calidad. Siempre avisaremos en la clase cuando
          se esté grabando. Si no quieres aparecer, puedes apagar tu cámara y tu micrófono y participar por el chat.
        </p>
        <p>
          Las grabaciones solo se comparten con los estudiantes y maestros de ese curso. No usamos tu imagen ni tu voz con fines publicitarios sin tu
          autorización expresa y por separado.
        </p>
      </>
    ),
  },
  {
    id: "contenido-usuario",
    title: "Lo que tú publicas",
    body: (
      <p>
        Las tareas, grabaciones, comentarios y reseñas que subas siguen siendo tuyos. Nos autorizas a guardarlos y mostrarlos dentro de la plataforma
        para prestarte el servicio. Las reseñas que marques como públicas pueden mostrarse en el sitio con tu nombre de pila. Puedes pedir que retiremos
        tu contenido en cualquier momento.
      </p>
    ),
  },
  {
    id: "tecnica",
    title: "Disponibilidad y requisitos técnicos",
    body: (
      <>
        <p>
          Para usar ADN Music necesitas una conexión estable a internet y un dispositivo con un navegador actualizado; para las clases en vivo, además,
          cámara y micrófono.
        </p>
        <p>
          Hacemos lo razonable para que la plataforma esté disponible todo el tiempo, pero puede haber interrupciones por mantenimiento, fallas de
          nuestros proveedores (alojamiento, video o pagos) o hechos de fuerza mayor o caso fortuito (art. 64 del Código Civil). En esos casos aplica la
          reposición o extensión del acceso descrita en la sección de reembolsos.
        </p>
      </>
    ),
  },
  {
    id: "responsabilidad",
    title: "Límites de responsabilidad",
    body: (
      <>
        <p>En la medida en que la ley lo permite:</p>
        <ul>
          <li>No respondemos por daños causados por tu conexión, tu equipo, el uso indebido de tu cuenta por terceros a quienes diste acceso, ni por el incumplimiento de estos términos de tu parte.</li>
          <li>No respondemos por lesiones derivadas de practicar un instrumento o cantar sin seguir las indicaciones de técnica y descanso del maestro.</li>
          <li>
            Cuando debamos responder por una falla del servicio, la reparación será la reposición del servicio o la devolución de lo que pagaste por el
            curso o el periodo afectado.
          </li>
        </ul>
        <p>
          Nada en estos términos limita los derechos que te da el Estatuto del Consumidor (Ley 1480 de 2011) ni nuestra responsabilidad por dolo o culpa
          grave. Si alguna cláusula resultara contraria a la ley, esa cláusula no se aplica y el resto de los términos sigue vigente.
        </p>
      </>
    ),
  },
  {
    id: "maestros",
    title: "Maestros",
    body: (
      <p>
        Los maestros prestan sus servicios a ADN Music de forma independiente y siguen nuestros estándares de calidad y conducta. Si tienes una queja
        sobre un maestro, escríbenos y la revisaremos. No contrates clases por fuera de la plataforma con maestros que conociste aquí mientras tengas un
        curso activo con nosotros: en ese caso ADN Music no responde por esas clases.
      </p>
    ),
  },
  {
    id: "terminacion",
    title: "Cierre de la cuenta",
    body: (
      <p>
        Puedes cerrar tu cuenta cuando quieras escribiéndonos {contact}. Al cerrarla pierdes el acceso a los cursos; los periodos pagados que no hayan
        comenzado se te devuelven. Nosotros podemos cerrar cuentas por las causas descritas en las reglas de uso, avisándote el motivo por correo.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "Cambios a estos términos",
    body: (
      <p>
        Podemos actualizar estos términos. Te avisaremos por correo y en la plataforma al menos quince (15) días antes de que el cambio entre en vigor.
        Los cambios no afectan lo que ya pagaste: el periodo en curso sigue con las condiciones con las que lo compraste. Si no estás de acuerdo con los
        nuevos términos, puedes cancelar antes de que entren en vigor.
      </p>
    ),
  },
  {
    id: "pqr",
    title: "Peticiones, quejas y reclamos",
    body: (
      <>
        <p>
          Escríbenos {contact}. Respondemos en un plazo máximo de <strong>quince (15) días hábiles</strong>. Si tu solicitud tiene que ver con tus datos
          personales, aplican los plazos de la <Link href="/privacidad" className="font-bold text-brand hover:underline">Política de privacidad</Link>.
        </p>
        <p>
          Si no quedas conforme con nuestra respuesta, puedes acudir a la <strong>Superintendencia de Industria y Comercio</strong> (www.sic.gov.co),
          autoridad de protección al consumidor en Colombia.
        </p>
      </>
    ),
  },
  {
    id: "ley",
    title: "Ley aplicable",
    body: (
      <p>
        Estos términos se rigen por las leyes de la República de Colombia. Antes de acudir a cualquier autoridad, te invitamos a escribirnos para buscar
        una solución directa. Cualquier controversia se resolverá ante las autoridades colombianas competentes, sin perjuicio de tu derecho, como
        consumidor, de acudir a la Superintendencia de Industria y Comercio o a los jueces de tu domicilio.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDoc
      title="Términos y condiciones"
      intro={<p>Las reglas claras para estudiar con nosotros: qué compras, cómo se paga, cómo se cancela y qué pasa si algo sale mal.</p>}
      sections={sections}
      other={{ href: "/privacidad", label: "Política de privacidad" }}
    />
  );
}
