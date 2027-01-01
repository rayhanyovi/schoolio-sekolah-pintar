import { Button } from "@/components/ui/button";

/** Akhir sebuah formulir di dialog: alasan gagalnya, Batal, dan Simpan. */
export function FormFooter({
  problem,
  isSaving,
  label = "Simpan",
  onCancel,
}: {
  problem: string;
  isSaving: boolean;
  label?: string;
  onCancel: () => void;
}) {
  return (
    <>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Menyimpan..." : label}
        </Button>
      </div>
    </>
  );
}
