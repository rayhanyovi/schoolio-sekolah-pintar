import Link from "next/link";
import { LostPage } from "./LostPage";

export default function NotFound() {
  return (
    <LostPage
      title="Halamannya tidak ada"
      text="Mungkin alamatnya salah ketik, atau halamannya sudah dipindah."
    >
      <Link className="btn" href="/dashboard">
        Ke beranda
      </Link>
    </LostPage>
  );
}
