/**
 * Menyalin tulisan, juga di alamat HTTP biasa yang tidak punya
 * `navigator.clipboard`. Gagal kalau peramban menolaknya.
 */
export const copyText = async (text: string) => {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const field = document.createElement("textarea");
  field.value = text;
  field.style.position = "fixed";
  field.style.opacity = "0";
  // Dialog yang terbuka menahan fokus di dalamnya, jadi ikut ditaruh di sana.
  (document.querySelector('[role="dialog"]') ?? document.body).append(field);
  field.select();
  const isCopied = document.execCommand("copy");
  field.remove();
  if (!isCopied) throw new Error("Belum tersalin");
};
