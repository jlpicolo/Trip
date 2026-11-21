"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatDayShort } from "@/lib/formatters";
import { placeMeta } from "@/lib/places";
import type { ToSchedule } from "@/lib/escale";

const SHOWN = 12;

/**
 * Planning limité à une escale (ouvert depuis un tampon de l'accueil) : rappel des dates et lieux de la ville
 * encore à programmer, à placer en un geste sur l'un des jours de l'escale.
 */
export function EscalePanel({ city, dates, nights, toSchedule, onSchedule }: {
  city: string;
  dates: string[];
  nights: number | null;
  toSchedule: ToSchedule[];
  onSchedule: (item: ToSchedule, date: string) => Promise<void>;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? toSchedule : toSchedule.slice(0, SHOWN);
  return (
    <section aria-label={`Escale à ${city}`} className="mb-6 flex flex-col gap-3 rounded-2xl border border-teal/40 bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="pin" size={18} className="shrink-0 text-teal" />
        <p className="min-w-0 flex-1 text-sm">
          <strong>Escale à {city}</strong> · {formatDayShort(dates[0])} → {formatDayShort(dates.at(-1)!)}
          {nights ? ` · ${nights} nuit${nights > 1 ? "s" : ""}` : ""}
        </p>
        <Link href="/planning" className="flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-sakura hover:bg-sakura-soft">
          Tout le planning
        </Link>
      </div>
      {toSchedule.length === 0 ? (
        <p className="text-sm text-mute">Tous les lieux enregistrés à {city} sont déjà programmés.</p>
      ) : (
        <>
          <p className="text-sm text-dim">
            {toSchedule.length} lieu{toSchedule.length > 1 ? "x" : ""} de {city} pas encore programmé{toSchedule.length > 1 ? "s" : ""} :
            choisissez un jour pour l&apos;ajouter.
          </p>
          <ul className="flex flex-col gap-1.5" aria-label={`Lieux à programmer à ${city}`}>
            {shown.map((item) => {
              const meta = placeMeta(item.place.category);
              return (
                <li key={item.place.id} className="flex items-center gap-2 rounded-xl bg-elev px-2.5 py-1.5">
                  <Icon name={meta.icon} size={16} className="shrink-0" style={{ color: meta.color }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {item.place.is_favorite && <span className="sr-only">Favori : </span>}
                    {item.place.name}
                    {item.idea && <span className="font-normal text-dim"> · idée</span>}
                  </span>
                  <select value="" aria-label={`Ajouter « ${item.place.name} » au…`}
                    onChange={(e) => e.target.value && onSchedule(item, e.target.value)}
                    className="min-h-10 max-w-[9.5rem] shrink-0 rounded-lg border border-line-strong bg-card px-2 text-xs font-semibold text-ink">
                    <option value="">Ajouter au…</option>
                    {dates.map((d) => <option key={d} value={d}>{formatDayShort(d)}</option>)}
                  </select>
                </li>
              );
            })}
          </ul>
          {toSchedule.length > SHOWN && (
            <button onClick={() => setAll(!all)} className="self-start text-sm font-semibold text-sakura">
              {all ? "Afficher moins" : `Afficher les ${toSchedule.length} lieux`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
