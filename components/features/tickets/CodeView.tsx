"use client";

import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getLocalDb } from "@/lib/db/schema";
import { drawCode } from "@/lib/codes";
import { SQUARE_CODES } from "@/lib/tickets";
import type { CodeFormat } from "@/lib/types/tickets";

/**
 * Code (QR, Aztec, code-barres…). L'image d'origine (découpée dans la capture importée) est affichée quand elle
 * est sur l'appareil : identique au pixel près à celle de l'émetteur. Sinon, le code est redessiné sur
 * l'appareil à partir de son contenu (même contenu, dessin différent) : aucun réseau nécessaire.
 */
export function CodeView({ format, value, label, large = false, documentId, original }: {
  format: CodeFormat; value: string; label: string; large?: boolean;
  /** Document enregistré : son image d'origine est cherchée sur l'appareil. */
  documentId?: string;
  /** Image d'origine pas encore enregistrée (aperçu du formulaire). */
  original?: Blob | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const stored = useLiveQuery(async () => (documentId ? (await getLocalDb().files.get(documentId))?.blob ?? null : null), [documentId]);
  const image = original ?? stored ?? null;
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!image || !image.type.startsWith("image/")) return;
    const url = URL.createObjectURL(image);
    // URL d'objet : ressource du navigateur créée et libérée avec l'effet (double montage compris).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(url);
    return () => {
      URL.revokeObjectURL(url);
      setSrc(null);
    };
  }, [image]);

  useEffect(() => {
    let cancelled = false;
    if (!canvas.current || src) return;
    drawCode(canvas.current, format, value, large ? 8 : 4)
      .then(() => !cancelled && setError(null))
      .catch(() => !cancelled && setError("Impossible de dessiner ce code : vérifiez son contenu et son format."));
    return () => {
      cancelled = true;
    };
  }, [format, value, large, src]);

  const square = SQUARE_CODES.has(format);
  const size = square ? (large ? "w-[min(86vw,70dvh)]" : "w-48") : (large ? "w-[min(94vw,900px)]" : "w-full max-w-80");
  if (src) {
    return (
      <div className="flex flex-col items-center gap-1">
        {/* eslint-disable-next-line @next/next/no-img-element -- image locale (blob), pas d'optimisation possible */}
        <img src={src} alt={label} className={`rounded-lg bg-white ${size} h-auto [image-rendering:pixelated]`} />
        {!large && <p className="text-xs text-mute">Image d&apos;origine du code</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <canvas ref={canvas} role="img" aria-label={label} hidden={!!error}
        className={`rounded-lg bg-white ${size} h-auto [image-rendering:pixelated]`} />
    </div>
  );
}
