"use client";

import { createContext, useContext } from "react";
import type { Traveler } from "@/hooks/useTrip";

/** Voyageurs du groupe, pour afficher « qui y va » sur les cartes d'activité sans passer la liste partout. */
export const TravelersContext = createContext<Map<string, Traveler>>(new Map());
export const useTravelerMap = () => useContext(TravelersContext);

/** Initiales colorées des participants (rien si tout le groupe). */
export function Participants({ ids }: { ids?: string[] }) {
  const map = useTravelerMap();
  const list = (ids ?? []).map((id) => map.get(id)).filter((t): t is Traveler => !!t);
  if (list.length === 0) return null;
  return (
    <span className="mt-1 flex items-center gap-1" aria-hidden="true">
      {list.map((t) => (
        <span key={t.id} className="grid size-5 place-items-center rounded-full text-[10px] font-bold text-[#0b1020]" style={{ background: t.color }} title={t.display_name}>
          {t.display_name.slice(0, 1).toUpperCase()}
        </span>
      ))}
    </span>
  );
}

export function participantNames(ids: string[] | undefined, map: Map<string, Traveler>): string {
  const names = (ids ?? []).map((id) => map.get(id)?.display_name).filter(Boolean) as string[];
  if (names.length === 0) return "";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`;
}
