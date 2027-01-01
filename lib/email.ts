/** Bentuk email yang masuk akal; bukan bukti bahwa alamatnya ada. */
export const isEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** Akun sekolah demo diberi akhiran supaya tidak kembar; itu tidak perlu dibaca. */
export const plainEmail = (value: string | null | undefined) =>
  value?.replace(/\+demo-[0-9a-f]+(?=@)/, "");
