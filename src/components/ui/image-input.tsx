"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { cn } from "./cn";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_MB = 12;

/**
 * Campo de imagem com pré-visualização antes de salvar.
 * Mostra a imagem atual (se houver), a nova escolhida e, opcionalmente, "Remover imagem atual".
 * A validação final (tipo real e tamanho) é feita no servidor.
 */
export function ImageInput({
  name, label, currentUrl, removable = true, hint, aspect = "aspect-video", multiple = false, required = false, className,
}: {
  name: string; label: string; currentUrl?: string | null; removable?: boolean; hint?: string;
  aspect?: string; multiple?: boolean; required?: boolean; className?: string;
}) {
  const id = useId();
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  // Depois de salvar, a imagem publicada muda: limpa a escolha local (evita reenviar o mesmo arquivo)
  useEffect(() => {
    setPreviews([]);
    setRemove(false);
    if (inputRef.current) inputRef.current.value = "";
  }, [currentUrl]);
  // Formulário limpo após enviar (ex.: galeria): some a prévia também
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const onReset = () => { setPreviews([]); setError(null); };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const bad = files.find((f) => !ACCEPT.split(",").includes(f.type));
    const big = files.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (bad || big) {
      setError(bad ? `"${bad.name}" não é JPG, PNG ou WEBP.` : `"${big!.name}" passa de ${MAX_MB} MB.`);
      e.target.value = "";
      setPreviews([]);
      return;
    }
    setError(null);
    setRemove(false);
    setPreviews(files.slice(0, 12).map((f) => URL.createObjectURL(f)));
  }

  const shown = previews.length ? previews : currentUrl && !remove ? [currentUrl] : [];
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <span className="block text-xs font-semibold uppercase tracking-wider text-smoke" id={`${id}-l`}>{label}</span>
      {shown.length > 0 && (
        <div className={cn("grid gap-2", shown.length > 1 ? "grid-cols-3 sm:grid-cols-4" : "max-w-xs")}>
          {shown.map((u) => (
            <div key={u} className={cn("relative overflow-hidden rounded-xl border border-white/10 bg-coal", shown.length > 1 ? "aspect-square" : aspect)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="size-full object-cover" />
              {previews.length > 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-ink">Nova</span>}
            </div>
          ))}
        </div>
      )}
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-steel bg-coal/60 px-4 text-sm text-bone/85 transition hover:border-gold/50 hover:text-gold-light focus-within:border-gold desk:min-h-10">
        <ImagePlus className="size-5 shrink-0" aria-hidden />
        <span className="truncate">{previews.length ? (multiple ? `${previews.length} foto(s) escolhida(s) — trocar` : "Escolher outra") : currentUrl ? "Trocar imagem" : multiple ? "Escolher fotos" : "Escolher imagem"}</span>
        <input ref={inputRef} id={id} type="file" name={name} accept={ACCEPT} multiple={multiple} required={required} onChange={onChange}
          aria-labelledby={`${id}-l`} className="sr-only" />
      </label>
      {hint && <p className="text-xs text-smoke/80">{hint}</p>}
      {error && <p className="text-xs text-red-300" role="alert">{error}</p>}
      {removable && currentUrl && !previews.length && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-bone/85 desk:min-h-8">
          <input type="checkbox" name={`remove_${name}`} checked={remove} onChange={(e) => setRemove(e.target.checked)} className="size-5 accent-[#c9a45c] desk:size-4" />
          <X className="size-4 text-red-300" aria-hidden /> Remover imagem atual
        </label>
      )}
    </div>
  );
}
