import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { readObject } from "@/lib/object-storage";
import { isAllowedUploadMimeType } from "@/lib/upload-rules";

const contentDisposition = (fileName: string) => {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
};

/** Hak akses harus sudah diperiksa sebelum memanggil ini. */
export const sendStoredFile = async (file: {
  storageKey: string | null | undefined;
  fileName: string;
  fileType: string;
}) => {
  const data = file.storageKey ? await readObject(file.storageKey) : null;
  if (!data) {
    return jsonError("NOT_FOUND", "Berkas tidak tersedia", 404);
  }
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "content-type": isAllowedUploadMimeType(file.fileType)
        ? file.fileType
        : "application/octet-stream",
      "content-length": String(data.length),
      "content-disposition": contentDisposition(file.fileName),
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
};
