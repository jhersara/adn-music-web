import {
  AudioPresets,
  type AudioCaptureOptions,
  type TrackPublishOptions,
} from "livekit-client";

/**
 * Voz normal: el navegador limpia eco, ruido y volumen (ideal para hablar).
 * Modo instrumento: sonido tal cual, en estéreo, sin compresión de silencios. Así una guitarra o una
 * voz cantada no se corta ni se aplana. La latencia nunca es cero: sirve para escuchar y corregir,
 * no para tocar sincronizados entre dos casas.
 */
export function captureFor(instrument: boolean): AudioCaptureOptions {
  return instrument
    ? {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 2,
        sampleRate: 48000,
      }
    : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
}

export function publishFor(instrument: boolean): TrackPublishOptions {
  return instrument
    ? {
        audioPreset: AudioPresets.musicHighQualityStereo,
        dtx: false,
        red: true,
        forceStereo: true,
      }
    : { audioPreset: AudioPresets.music, dtx: true, red: true };
}
