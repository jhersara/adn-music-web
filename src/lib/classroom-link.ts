/** Dirección del aula virtual de una clase dentro del sitio. */
export const classroomPath = (sessionId: string) => `/aula/${sessionId}`;

/**
 * A dónde lleva «Entrar a la clase»: al enlace externo si el maestro puso uno (Meet, Zoom…),
 * o al aula virtual de ADN Music si lo dejó vacío.
 */
export const joinHref = (
  sessionId: string,
  meetingUrl: string | null | undefined,
) => meetingUrl || classroomPath(sessionId);

/** ¿El enlace abre otro sitio? (para abrirlo en otra pestaña). */
export const isExternal = (href: string) => /^https?:\/\//.test(href);
