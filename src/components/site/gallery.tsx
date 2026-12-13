"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export function Gallery({ images }: { images: { id: string; url: string; caption: string | null }[] }) {
  const [i, setI] = useState<number | null>(null);
  const close = useCallback(() => setI(null), []);
  const move = useCallback((d: number) => setI((v) => (v === null ? v : (v + d + images.length) % images.length)), [images.length]);
  useEffect(() => {
    if (i === null) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") move(1);
      if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", on);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", on); document.body.style.overflow = ""; };
  }, [i, close, move]);

  return (
    <>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {images.map((img, idx) => (
          <button key={img.id} onClick={() => setI(idx)}
            className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-graphite focus-visible:outline-2 focus-visible:outline-gold"
            aria-label={`Ampliar foto${img.caption ? `: ${img.caption}` : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={img.caption ?? "Trabalho da Barbearia dos Mano"} loading="lazy"
              className="size-full object-cover transition duration-500 group-hover:scale-105" />
          </button>
        ))}
      </div>
      {i !== null && (
        <div role="dialog" aria-modal="true" aria-label="Foto ampliada" className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4" onClick={close}>
          <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2" onClick={close} aria-label="Fechar"><X /></button>
          <button className="absolute left-2 rounded-full bg-white/10 p-2 md:left-6" onClick={(e) => { e.stopPropagation(); move(-1); }} aria-label="Anterior"><ChevronLeft /></button>
          <figure className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[i].url} alt={images[i].caption ?? "Trabalho da Barbearia dos Mano"} className="max-h-[85vh] w-auto rounded-lg object-contain" />
            {images[i].caption && <figcaption className="mt-3 text-center text-sm text-smoke">{images[i].caption}</figcaption>}
          </figure>
          <button className="absolute right-2 rounded-full bg-white/10 p-2 md:right-6" onClick={(e) => { e.stopPropagation(); move(1); }} aria-label="Próxima"><ChevronRight /></button>
        </div>
      )}
    </>
  );
}
