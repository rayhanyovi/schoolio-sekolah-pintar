/** Bentuk email yang masuk akal; bukan bukti bahwa alamatnya ada. */
export const isEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
