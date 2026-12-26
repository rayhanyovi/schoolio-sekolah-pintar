import { useRef, useState } from "react";
import { getErrorMessage } from "@/lib/utils";

/**
 * Menyimpan dari sebuah formulir: sekali jalan walau tombolnya ditekan dua kali,
 * dan alasan gagalnya tampil di formulir itu tanpa menghapus isiannya.
 */
export function useSave(fallback = "Belum tersimpan. Coba lagi sebentar.") {
  const running = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const save = async (work: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setIsSaving(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(getErrorMessage(error, fallback));
    } finally {
      running.current = false;
      setIsSaving(false);
    }
  };
  return { isSaving, problem, setProblem, save };
}
