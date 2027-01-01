"use client";

import type { ComponentProps } from "react";
import { TaskIcon } from "@/components/dash/icons";

/** Pemilih berkas dengan kata-kata sendiri; bawaan peramban ikut bahasa peramban. */
export function FileInput({
  file,
  ...props
}: Omit<ComponentProps<"input">, "type" | "className"> & {
  file: File | null;
}) {
  return (
    <label className="file-input">
      <input type="file" className="sr-only" {...props} />
      <span className="mark" data-hue="sky" aria-hidden="true">
        <TaskIcon />
      </span>
      <span className="name">{file ? file.name : "Belum ada berkas"}</span>
      <span className="pick">{file ? "Ganti" : "Pilih berkas"}</span>
    </label>
  );
}
