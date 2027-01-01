import { createHash, randomBytes } from "node:crypto";

export {
  isAllowedUploadMimeType,
  MAX_UPLOAD_SIZE_BYTES,
  toFileSizeLabel,
} from "@/lib/upload-rules";

export const sanitizeFileName = (value: string) =>
  value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120) || "file";

export const createUploadToken = () => {
  const token = randomBytes(24).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return { token, tokenHash };
};

export const hashUploadToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const buildUploadStorageKey = (
  materialId: string,
  intentId: string,
  fileName: string
) => `materials/${materialId}/${intentId}/${sanitizeFileName(fileName)}`;
