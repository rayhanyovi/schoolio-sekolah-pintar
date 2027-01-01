"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Play, Search } from "lucide-react";
import "@/components/landing/base.css";
import "./help.css";
import { TONES } from "@/components/landing/EntrySide";
import { landingFonts } from "@/components/landing/fonts";
import { PERSON } from "@/components/dash/menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { helpAt, helpFor, search, type Help, type Viewer } from "@/lib/help/find";
import { PAGES } from "@/lib/help/guides";
import { forDevice, recordingKey } from "@/lib/help/recording";
import type { Ask, Device, Guide } from "@/lib/help/types";
import { isCalm, Tour } from "./Tour";

/** Di bawah lebar ini Schoolio memakai tampilan HP, jadi filmnya juga. */
const PHONE = "(max-width: 767px)";

function useDevice(): Device {
  const [device, setDevice] = useState<Device>(() => (matchMedia(PHONE).matches ? "phone" : "desktop"));
  useEffect(() => {
    const query = matchMedia(PHONE);
    const update = () => setDevice(query.matches ? "phone" : "desktop");
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return device;
}

export default function HelpDialog({
  open,
  onClose,
  role,
  isSaas,
}: Viewer & { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const all = useMemo(() => {
    const pages = helpFor(PAGES, { role, isSaas });
    // Di demo tidak ada pendaftaran, dan di luar demo tidak ada sekolah contoh.
    const isDemo = pathname.endsWith("/demo");
    return role ? pages : pages.filter(({ route }) => (route === "/demo") === isDemo);
  }, [role, isSaas, pathname]);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className={`lp help ${landingFonts}`}
        style={{ "--tone": TONES[role ? PERSON[role] : "admin"] } as CSSProperties}
        // Fokus ke kolom cari akan membuka papan ketik di HP.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <Body all={all} start={helpAt(all, pathname)} role={role} />
      </DialogContent>
    </Dialog>
  );
}

function Body({ all, start, role }: { all: Help[]; start: Help | undefined; role: Viewer["role"] }) {
  const device = useDevice();
  const [page, setPage] = useState(start);
  const [guide, setGuide] = useState<Guide | undefined>(start?.guides[0]);
  const [step, setStep] = useState(0);
  const [jump, setJump] = useState<{ to: number; n: number } | null>(null);
  const [query, setQuery] = useState("");
  const [isListing, setIsListing] = useState(false);
  const side = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const last = useRef(0);

  const says = useMemo(() => guide?.steps.map(({ say }) => forDevice(say, device)) ?? [], [guide, device]);
  const found = useMemo(() => search(all, query), [all, query]);
  const isSearching = query.trim() !== "";

  // Daftarnya ikut bergeser ke langkah yang sedang diputar, selama orangnya masih
  // melihat langkah sebelumnya. Kalau sudah pindah membaca yang lain, jangan ditarik.
  useEffect(() => {
    const [list, items, before] = [side.current, steps.current?.children, last.current];
    last.current = step;
    const item = items?.[step];
    if (!list || !item) return;
    const scroller = [list, list.parentElement!].find(
      (element) => getComputedStyle(element).overflowY === "auto" && element.scrollHeight > element.clientHeight,
    );
    if (!scroller) return;
    const view = scroller.getBoundingClientRect();
    // Di layar sempit filmnya menempel di atas, jadi daftarnya mulai di bawah film.
    const top = scroller === list ? view.top : scroller.querySelector(".tour")!.getBoundingClientRect().bottom;
    const from = (items[before] ?? item).getBoundingClientRect();
    if (from.bottom < top || from.top > view.bottom) return;
    const box = item.getBoundingClientRect();
    const by = box.bottom > view.bottom ? box.bottom - view.bottom + 16 : box.top < top ? box.top - top - 16 : 0;
    if (by) scroller.scrollBy({ top: by, behavior: isCalm() ? "auto" : "smooth" });
  }, [step]);

  if (!page) return <DialogTitle>Bantuan</DialogTitle>;

  const open = (nextPage: Help, next: Guide | undefined) => {
    setPage(nextPage);
    setGuide(next);
    setStep(0);
    setJump(null);
    setQuery("");
    setIsListing(false);
    side.current?.scrollTo({ top: 0 });
    side.current?.parentElement?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const others = page.guides.filter((item) => item !== guide);

  return (
    <>
      <header>
        <DialogTitle>Bantuan: {page.title}</DialogTitle>
        <DialogDescription>{page.about}</DialogDescription>
      </header>

      {guide && (
        <Tour
          recording={recordingKey(guide, role)}
          device={device}
          title={guide.title}
          says={says}
          onStep={setStep}
          jump={jump}
          isAway={isSearching || isListing}
        />
      )}

      <div className="side" ref={side}>
        <label className="find">
          <Search aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Mau tahu cara apa?"
            aria-label="Cari bantuan"
          />
        </label>

        {isSearching ? (
          <>
            <p className="vh" role="status">
              {found.length ? `${found.reduce((n, { guides, asks }) => n + guides.length + asks.length, 0)} bantuan ditemukan` : ""}
            </p>
            {found.length === 0 && (
              <p>Belum ada bantuan tentang itu. Coba kata yang lebih pendek, misalnya &quot;nilai&quot; atau &quot;kata sandi&quot;.</p>
            )}
            {found.map(({ page: item, guides, asks }) => (
              <section key={item.route}>
                <h3>{item.title}</h3>
                <Guides guides={guides} onPick={(next) => open(item, next)} />
                <Asks asks={asks} />
              </section>
            ))}
          </>
        ) : isListing ? (
          <>
            <button type="button" className="plain" onClick={() => setIsListing(false)}>
              Kembali ke {page.title}
            </button>
            {all.map((item) => (
              <section key={item.route}>
                <h3>{item.title}</h3>
                <Guides guides={item.guides} onPick={(next) => open(item, next)} />
              </section>
            ))}
          </>
        ) : (
          <>
            {guide && (
              <section className="now">
                <h3>{guide.title}</h3>
                <ol className="steps" ref={steps}>
                  {says.map((say, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        aria-current={i === step ? "step" : undefined}
                        onClick={() => setJump({ to: i, n: (jump?.n ?? 0) + 1 })}
                      >
                        <span>{i + 1}</span>
                        {say}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {others.length > 0 && (
              <section>
                <h3>{guide ? "Yang lain di halaman ini" : "Di halaman ini"}</h3>
                <Guides guides={others} onPick={(next) => open(page, next)} />
              </section>
            )}
            {page.asks.length > 0 && (
              <section>
                <h3>Sering ditanyakan</h3>
                <Asks asks={page.asks} />
              </section>
            )}
            {all.length > 1 && (
              <button type="button" className="plain" onClick={() => setIsListing(true)}>
                Bantuan untuk halaman lain
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Guides({ guides, onPick }: { guides: Guide[]; onPick: (guide: Guide) => void }) {
  return (
    <ul className="guides">
      {guides.map((guide) => (
        <li key={guide.id}>
          <button type="button" onClick={() => onPick(guide)}>
            <Play aria-hidden />
            <span>{guide.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Asks({ asks }: { asks: Ask[] }) {
  return asks.map(({ q, a }) => (
    <details key={q}>
      <summary>
        {q}
        <ChevronDown aria-hidden />
      </summary>
      <p>{a}</p>
    </details>
  ));
}
