import { VideoPresets, type RoomOptions } from "livekit-client";
import { captureFor, publishFor } from "./audio";
import type { Choices } from "./lobby";

/** Opciones de la sala según lo que la persona eligió en la sala de espera. */
export const roomOptionsFor = (choices: Choices): RoomOptions => ({
  adaptiveStream: true,
  dynacast: true,
  audioCaptureDefaults: {
    deviceId: choices.audioId,
    ...captureFor(choices.instrument),
  },
  videoCaptureDefaults: {
    deviceId: choices.videoId,
    resolution: VideoPresets.h720.resolution,
  },
  publishDefaults: {
    ...publishFor(choices.instrument),
    videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360],
  },
});
