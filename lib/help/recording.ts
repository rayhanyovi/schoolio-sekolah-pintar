import type { Role } from "@/lib/constants";
import type { Device, Guide } from "./types";

/** Folder rekaman sebuah panduan di dalam public/help. */
export const recordingKey = (guide: Guide, role?: Role) =>
  guide.perRole && role ? `${guide.id}-${role.toLowerCase()}` : guide.id;

export const recordingUrl = (key: string, device: Device, file = "tour.json") =>
  `/help/${key}/${device}/${file}`;

/** Kalimat atau sasaran untuk perangkat ini. */
export const forDevice = <T>(value: T | { desktop: T; phone: T }, device: Device): T =>
  typeof value === "object" && value !== null && "desktop" in value
    ? value[device]
    : (value as T);
