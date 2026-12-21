/**
 * Lo que cambia entre el aula de una clase y una sala de reunión: las palabras y las acciones de
 * moderación (todas se validan en el servidor).
 */
export type ModResult = { ok: boolean; message: string };

export type RoomKit = {
  words: {
    /** "aula" o "sala". */
    place: string;
    host: string;
    member: string;
    /** Texto del botón y de la confirmación para terminar. */
    end: string;
    endConfirm: string;
    /** Texto vacío del chat. */
    chatEmpty: string;
  };
  mute: (identity?: string) => Promise<ModResult>;
  remove: (identity: string) => Promise<ModResult>;
  end: () => Promise<ModResult>;
  /** Solo en salas con aprobación de entrada. */
  admit?: (identity: string) => Promise<ModResult>;
  reject?: (identity: string) => Promise<ModResult>;
};

export type LiveMeta = { role?: string; waiting?: boolean };

/** Lee el papel de un participante (lo firma el servidor en su pase de entrada). */
export function metaOf(p: { metadata?: string }): LiveMeta {
  try {
    return JSON.parse(p.metadata || "{}") as LiveMeta;
  } catch {
    return {};
  }
}
