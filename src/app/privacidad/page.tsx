import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc, type LegalSection } from "@/components/legal/legal-doc";
import { BUSINESS, orPending } from "@/lib/business";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Cómo ADN Music trata tus datos personales según la Ley 1581 de 2012: qué recogemos, para qué, tus derechos y cómo ejercerlos.",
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
    id: "responsable",
    title: "Responsable del tratamiento",
    body: (
      <>
        <p>El responsable de tus datos personales es:</p>
        <ul>
          <li><strong>Nombre:</strong> {orPending(b.holder, "nombre del titular")} (ADN Music)</li>
          <li><strong>Identificación:</strong> {orPending(b.holderId, "cédula o NIT")}</li>
          <li><strong>Dirección:</strong> {orPending(b.address, "dirección")}, {orPending(b.city, "ciudad")}, Colombia</li>
          <li><strong>Correo:</strong> {orPending(b.email, "correo de contacto")}</li>
          {b.whatsapp && <li><strong>WhatsApp:</strong> +{b.whatsapp}</li>}
        </ul>
        <p>
          Esta política cumple la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015), que regulan la protección de datos
          personales en Colombia.
        </p>
      </>
    ),
  },
  {
    id: "datos",
    title: "Qué datos recogemos",
    body: (
      <ul>
        <li><strong>De registro:</strong> nombre, correo electrónico y contraseña (guardada cifrada; nadie en ADN Music puede verla).</li>
        <li><strong>De perfil, si los das:</strong> teléfono, ciudad, país, foto, biografía y preferencias de notificación.</li>
        <li><strong>Académicos:</strong> cursos en los que te inscribes, progreso, tareas, calificaciones, asistencia, certificados y reseñas.</li>
        <li>
          <strong>De pago:</strong> valor, fecha, curso y estado de cada pago, y la referencia de la transacción. Los datos de tu tarjeta o cuenta
          bancaria los recibe directamente la pasarela de pagos; nosotros no los vemos ni los guardamos.
        </li>
        <li>
          <strong>De clases en vivo:</strong> tu imagen y tu voz cuando enciendes cámara o micrófono, los mensajes del chat y, cuando la clase se graba,
          esa grabación.
        </li>
        <li>
          <strong>De navegación:</strong> páginas visitadas del sitio público con un identificador anónimo de visita que dura lo que dura la pestaña
          abierta. No usamos cookies de publicidad ni de rastreo de terceros. Si tu navegador tiene activada la opción «No rastrear», no contamos tus
          visitas.
        </li>
        <li>
          <strong>Del programa para esposas de pastores:</strong> nombre, correo, teléfono, iglesia y el mensaje que nos envíes.
        </li>
      </ul>
    ),
  },
  {
    id: "finalidades",
    title: "Para qué los usamos",
    body: (
      <ul>
        <li>Crear y administrar tu cuenta y darte acceso a los cursos y clases que compraste.</li>
        <li>Procesar pagos, emitir recibos y atender reembolsos y reversiones.</li>
        <li>Llevar tu progreso, tu asistencia y emitir tus certificados.</li>
        <li>Enviarte avisos del servicio: confirmaciones, recordatorios de clase, avisos de renovación, cambios en los términos y respuestas a tus solicitudes.</li>
        <li>Atender peticiones, quejas y reclamos, y prevenir fraudes y usos indebidos de la plataforma.</li>
        <li>Mejorar la plataforma con estadísticas agregadas que no te identifican.</li>
        <li>Pagar a los maestros según las clases dictadas y validadas.</li>
        <li>
          Enviarte novedades y promociones de ADN Music <strong>solo si lo autorizas</strong>. Puedes dejar de recibirlas en cualquier momento desde el
          enlace del correo o tu perfil.
        </li>
        <li>Cumplir obligaciones legales, contables y tributarias, y atender requerimientos de autoridades.</li>
      </ul>
    ),
  },
  {
    id: "sensibles",
    title: "Datos sensibles e imagen",
    body: (
      <p>
        Tu imagen y tu voz en las clases en vivo pueden considerarse datos sensibles. No estás obligado a darlos: puedes participar con la cámara y el
        micrófono apagados. Solo los usamos para la clase y, cuando se graba, para que los estudiantes y maestros de ese curso puedan repasarla. Nunca los
        usamos con fines publicitarios sin tu autorización expresa y por separado.
      </p>
    ),
  },
  {
    id: "menores",
    title: "Datos de niñas, niños y adolescentes",
    body: (
      <p>
        Tratamos datos de menores de edad solo con la autorización de su padre, madre o representante legal, respetando su interés superior y sus
        derechos fundamentales (art. 7 de la Ley 1581 de 2012). El representante puede ejercer en cualquier momento los derechos del menor descritos en
        esta política.
      </p>
    ),
  },
  {
    id: "autorizacion",
    title: "Tu autorización",
    body: (
      <p>
        Al crear tu cuenta o enviar un formulario, nos autorizas de forma previa, expresa e informada a tratar tus datos para las finalidades de esta
        política. Guardamos prueba de esa autorización. Puedes revocarla en cualquier momento, salvo cuando debamos conservar los datos por una obligación
        legal o contractual vigente (por ejemplo, la facturación de un pago).
      </p>
    ),
  },
  {
    id: "derechos",
    title: "Tus derechos",
    body: (
      <>
        <p>Como titular de los datos tienes derecho a:</p>
        <ul>
          <li>Conocer, actualizar y rectificar tus datos.</li>
          <li>Pedir prueba de la autorización que nos diste.</li>
          <li>Saber qué uso le hemos dado a tus datos.</li>
          <li>Revocar la autorización y pedir que eliminemos tus datos, cuando no exista un deber legal o contractual de conservarlos.</li>
          <li>Acceder gratis a tus datos.</li>
          <li>Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber agotado el trámite con nosotros.</li>
        </ul>
        <p>Muchos datos los puedes actualizar tú mismo desde tu perfil.</p>
      </>
    ),
  },
  {
    id: "procedimiento",
    title: "Cómo ejercer tus derechos",
    body: (
      <>
        <p>
          Escríbenos {contact}, desde el correo de tu cuenta o con un documento que te identifique, indicando qué quieres hacer. Si lo pide otra persona en
          tu nombre, debe acreditar que te representa.
        </p>
        <ul>
          <li>
            <strong>Consultas</strong> (qué datos tenemos y cómo los usamos): respondemos en máximo <strong>diez (10) días hábiles</strong>, prorrogables
            por cinco (5) días hábiles más, avisándote el motivo.
          </li>
          <li>
            <strong>Reclamos</strong> (corregir, actualizar, eliminar o revocar): respondemos en máximo <strong>quince (15) días hábiles</strong>,
            prorrogables por ocho (8) días hábiles más, avisándote el motivo. Si el reclamo está incompleto, te pediremos lo que falte dentro de los cinco
            (5) días hábiles siguientes.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "terceros",
    title: "Con quién compartimos tus datos",
    body: (
      <>
        <p>No vendemos ni alquilamos tus datos. Solo los compartimos con:</p>
        <ul>
          <li>Los maestros de tus cursos, en lo necesario para darte clase (nombre, progreso, tareas y asistencia).</li>
          <li>
            Proveedores que nos ayudan a prestar el servicio, como encargados del tratamiento y bajo acuerdos de confidencialidad: alojamiento y base de
            datos (Supabase y Vercel), pasarela de pagos, envío de correos y servicio de video para las clases en vivo.
          </li>
          <li>Autoridades, cuando una ley o una orden judicial lo exija.</li>
        </ul>
        <p>
          Algunos de estos proveedores guardan los datos en servidores ubicados en Estados Unidos, país con un nivel adecuado de protección según la
          Superintendencia de Industria y Comercio. Al aceptar esta política autorizas esa transferencia internacional, que solo se hace para las
          finalidades aquí descritas.
        </p>
      </>
    ),
  },
  {
    id: "seguridad",
    title: "Seguridad",
    body: (
      <p>
        Usamos conexiones cifradas, contraseñas cifradas, control de acceso por roles (cada persona solo ve lo que le corresponde) y registro de las
        acciones administrativas. Ningún sistema es infalible: si ocurre un incidente que afecte tus datos, te avisaremos y lo reportaremos a la
        Superintendencia de Industria y Comercio como exige la ley.
      </p>
    ),
  },
  {
    id: "conservacion",
    title: "Cuánto tiempo guardamos tus datos",
    body: (
      <p>
        Mientras tengas una cuenta activa y, después, solo el tiempo necesario para cumplir obligaciones legales (por ejemplo, los registros contables de
        pagos se conservan diez años según el Código de Comercio) o para atender reclamos pendientes. Cuando pidas eliminar tu cuenta, borramos o
        anonimizamos tus datos personales, salvo los que debamos conservar por ley.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies y almacenamiento del navegador",
    body: (
      <p>
        Usamos solo cookies técnicas necesarias para mantener tu sesión iniciada y proteger tu cuenta, y el almacenamiento de la pestaña para el
        identificador anónimo de visita. No usamos cookies de publicidad. Si bloqueas las cookies, no podrás iniciar sesión.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "Cambios a esta política",
    body: (
      <p>
        Si cambiamos esta política de forma sustancial, te avisaremos por correo y en la plataforma antes de aplicar el cambio. Si el cambio afecta las
        finalidades para las que autorizaste el uso de tus datos, te pediremos una nueva autorización. Consulta también los{" "}
        <Link href="/terminos" className="font-bold text-brand hover:underline">Términos y condiciones</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalDoc
      title="Política de privacidad"
      intro={<p>Qué datos tuyos guardamos, para qué, con quién los compartimos y cómo puedes consultarlos, corregirlos o pedir que los borremos.</p>}
      sections={sections}
      other={{ href: "/terminos", label: "Términos y condiciones" }}
    />
  );
}
