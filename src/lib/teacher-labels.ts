/** Textos compartidos por las páginas y los formularios del panel del maestro. */
export const SUBMISSION_LABELS: Record<string, string> = {
  voice: "Nota de voz",
  audio: "Audio",
  video: "Video",
  sheet_music: "Partitura",
  document: "Documento",
  text: "Texto escrito",
  exercise: "Ejercicio",
};

export const ASSIGNMENT_STATUS: Record<string, [string, string]> = {
  draft: ["Borrador", "text-muted"],
  published: ["Publicada", "text-success"],
  closed: ["Cerrada", "text-muted"],
};

export const SUBMISSION_STATUS: Record<string, [string, string]> = {
  submitted: ["Por calificar", "text-brand"],
  late: ["Entregada tarde", "text-brand"],
  reviewed: ["Calificada", "text-success"],
  returned: ["Devuelta", "text-muted"],
};
