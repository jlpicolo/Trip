"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { DayLink } from "@/lib/route-plan";

const linkCls = "inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line-strong px-3 text-sm font-semibold hover:bg-elev";

function Segments({ links }: { links: DayLink[] }) {
  return (
    <>
      {links.map((l, i) => (
        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
          <Icon name="external" size={16} />
          <span className="min-w-0 truncate">Partie {i + 1}/{links.length} : {l.first} → {l.last}</span>
        </a>
      ))}
    </>
  );
}

/** Liens Google Maps d'une journée complète (dans la carte, mode Parcours). */
export function GoogleDayLinks({ links }: { links: DayLink[] }) {
  if (links.length === 0) return null;
  if (links.length === 1) {
    return (
      <a href={links[0].url} target="_blank" rel="noopener noreferrer" className={linkCls}>
        <Icon name="external" size={16} /> Journée dans Google Maps
      </a>
    );
  }
  return (
    <div className="flex w-full flex-col gap-1.5">
      <p className="text-xs text-mute">Google Maps accepte 9 étapes intermédiaires : la journée s&apos;ouvre en {links.length} parties qui se suivent.</p>
      <Segments links={links} />
    </div>
  );
}

/**
 * Bouton compact de l'en-tête d'une journée du planning : ouvre directement Google Maps, ou affiche les
 * parties d'une journée trop longue pour un seul lien.
 */
export function GoogleDayButton({ links, dayTitle }: { links: DayLink[]; dayTitle: string }) {
  const [open, setOpen] = useState(false);
  if (links.length === 0) return null;
  const label = `Ouvrir le parcours du ${dayTitle} dans Google Maps`;
  const cls = "grid size-10 place-items-center rounded-full text-night hover:bg-night-soft";
  if (links.length === 1) {
    return <a href={links[0].url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={cls}><Icon name="external" size={18} /></a>;
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${label} (${links.length} parties)`} className={cls}>
        <Icon name="external" size={18} />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-20 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-1.5 rounded-2xl border border-line-strong bg-card p-3 shadow-lg">
          <p className="text-xs text-mute">Google Maps accepte 9 étapes intermédiaires : la journée s&apos;ouvre en {links.length} parties qui se suivent.</p>
          <Segments links={links} />
        </div>
      )}
    </div>
  );
}
