import { useState } from "react";

/**
 * Nilai yang sama selama terbuka, lalu tetap yang terakhir saat ditutup. Tanpa
 * ini judul dan isi dialog sempat berganti sementara animasi tutupnya berjalan.
 * Nilainya harus tetap antar-render: objek yang dibuat di tempat akan berputar.
 */
export function useFrozen<T>(open: boolean, value: T): T {
  const [kept, setKept] = useState(value);
  if (open && kept !== value) setKept(value);
  return open ? value : kept;
}
