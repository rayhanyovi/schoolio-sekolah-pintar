"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { draw, Frames } from "@/lib/help/draw";
import { recordingUrl } from "@/lib/help/recording";
import { makeCamera, makeFilm, stepAt, type Film } from "@/lib/help/timeline";
import type { Device, Recording } from "@/lib/help/types";

export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SLOW = 0.55;

type Loaded = { key: string; film: Film; frames: Frames };

/**
 * Film sebuah panduan: kameranya mengikuti kursor dan mendekat ke tombol yang
 * ditekan. Gambarnya rekaman layar Schoolio sendiri, lihat scripts/help.
 */
export function Tour({
  recording,
  device,
  title,
  says,
  onStep,
  jump,
  isAway,
}: {
  recording: string;
  device: Device;
  title: string;
  /** Kalimat tiap langkah. Harus tetap antar-render. */
  says: string[];
  onStep: (index: number) => void;
  /** Langkah yang dipilih di luar pemutar. `n` membuatnya baru lagi. */
  jump: { to: number; n: number } | null;
  /** Orangnya sedang mencari bantuan lain, jadi filmnya menunggu. */
  isAway: boolean;
}) {
  const key = `${recording}/${device}`;
  const canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const time = useRef(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<{ w: number; h: number; dpr: number } | null>(null);

  const isHere = loaded?.key === key;
  const film = isHere ? loaded.film : null;
  const frames = isHere ? loaded.frames : null;
  const hasFailed = failed === key;
  const camera = useMemo(() => (film && stage ? makeCamera(film, stage.w / stage.h) : null), [film, stage]);

  const show = useCallback(
    (index: number) => {
      setStep(index);
      onStep(index);
    },
    [onStep],
  );

  useEffect(() => {
    let isCurrent = true;
    const open = async () => {
      const response = await fetch(recordingUrl(recording, device));
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as Recording;
      const film = makeFilm(data, says, device);
      const names = [data.first, ...film.patches.map(([name]) => name)];
      const frames = new Frames(
        film,
        names.map((name) => recordingUrl(recording, device, name)),
      );
      await frames.load(() => {
        // Cukup layar pertama untuk mulai; sisanya menyusul selagi diputar.
        if (!isCurrent || !frames.has(0)) return;
        setLoaded((now) => (now?.frames === frames ? now : { key, film, frames }));
      });
    };
    time.current = 0;
    open().catch(() => isCurrent && setFailed(key));
    return () => {
      isCurrent = false;
    };
  }, [recording, device, key, says, attempt]);

  // Film yang baru dibuka langsung jalan, kecuali orangnya minta layar yang tenang.
  useEffect(() => {
    if (!film) return;
    time.current = isCalm() ? film.steps[0].rest : 0;
    show(0);
    setIsOver(false);
    setIsPlaying(!isCalm());
  }, [film, show]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      setStage((now) => (now?.w === w && now.h === h && now.dpr === dpr ? now : { w, h, dpr }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const paint = useCallback(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen || !film || !frames || !stage || !camera) return;
    draw(pen, stage, film, camera, frames, time.current);
    film.steps.forEach(({ from, to }, i) => {
      const done = Math.min(Math.max((time.current - from) / (to - from), 0), 1);
      bars.current[i]?.style.setProperty("transform", `scaleX(${done})`);
    });
  }, [film, frames, stage, camera]);

  // Ukuran kanvas diubah lewat DOM, karena mengubahnya juga menghapus gambarnya.
  useEffect(() => {
    const element = canvas.current;
    if (!element || !stage) return;
    element.width = Math.round(stage.w * stage.dpr);
    element.height = Math.round(stage.h * stage.dpr);
    paint();
  }, [stage, paint]);

  useEffect(() => {
    if (!isPlaying || isAway || !film || !frames) return;
    let last = performance.now();
    let request = 0;
    let shown = stepAt(film, time.current);
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      const passed = Math.min(now - last, 60) * (isSlow ? SLOW : 1);
      last = now;
      const next = Math.min(time.current + passed, film.end);
      const change = film.changes.findLast(({ from }) => from <= next);
      if (change && !frames.has(change.b)) return;
      time.current = next;
      paint();
      const index = stepAt(film, next);
      if (index !== shown) show((shown = index));
      if (next >= film.end) {
        setIsPlaying(false);
        setIsOver(true);
      }
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [isPlaying, isAway, isSlow, film, frames, paint, show]);

  const goTo = useCallback(
    (index: number) => {
      if (!film || !frames) return;
      const to = Math.min(Math.max(index, 0), film.steps.length - 1);
      const calm = isCalm();
      const at = calm ? film.steps[to].rest : film.steps[to].from;
      time.current = at;
      const change = film.changes.findLast(({ from }) => from <= at);
      if (!change || frames.has(change.b)) paint();
      show(to);
      setIsOver(false);
      setIsPlaying(!calm);
    },
    [film, frames, paint, show],
  );

  useEffect(() => {
    if (jump) goTo(jump.to);
    // Hanya saat orangnya memilih langkah, bukan saat filmnya berganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  const toggle = () => {
    if (!film) return;
    if (isOver) {
      time.current = 0;
      show(0);
      setIsOver(false);
      setIsPlaying(true);
    } else setIsPlaying(!isPlaying);
  };

  const main = isOver ? "Ulangi dari awal" : isPlaying ? "Berhenti sebentar" : "Putar";
  return (
    <div className="tour" data-away={isAway || undefined}>
      <div className="stage" data-device={device} onClick={toggle}>
        <canvas ref={canvas} role="img" aria-label={`Film: ${title}. Langkah-langkahnya juga ditulis di sebelah film ini.`} hidden={hasFailed} />
        {!film && !hasFailed && <p role="status">Sebentar...</p>}
        {hasFailed && (
          <p role="alert">
            Filmnya belum bisa dibuka. Langkahnya tetap bisa dibaca di sini.
            <button
              type="button"
              className="plain"
              onClick={(event) => {
                event.stopPropagation();
                setFailed(null);
                setAttempt(attempt + 1);
              }}
            >
              Coba lagi
            </button>
          </p>
        )}
      </div>
      <div className="controls">
        <button type="button" className="main" onClick={toggle} disabled={!film} aria-label={main} title={main}>
          {isOver ? <RotateCcw aria-hidden /> : isPlaying ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
        <div className="bars">
          {says.map((say, i) => (
            <button
              key={i}
              type="button"
              disabled={!film}
              onClick={() => goTo(i)}
              aria-label={`Langkah ${i + 1}: ${say}`}
              aria-current={i === step ? "step" : undefined}
            >
              <i
                ref={(element) => {
                  bars.current[i] = element;
                }}
              />
            </button>
          ))}
        </div>
        <button type="button" onClick={() => goTo(step - 1)} disabled={!film || step === 0} aria-label="Langkah sebelumnya" title="Langkah sebelumnya">
          <SkipBack aria-hidden />
        </button>
        <button type="button" onClick={() => goTo(step + 1)} disabled={!film || step === says.length - 1} aria-label="Langkah berikutnya" title="Langkah berikutnya">
          <SkipForward aria-hidden />
        </button>
        <button type="button" className="slow" aria-pressed={isSlow} onClick={() => setIsSlow(!isSlow)}>
          Pelan
        </button>
      </div>
    </div>
  );
}
