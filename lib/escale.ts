import type { Activity, Place } from "@/lib/types/planning";

const cityKey = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Journées d'une escale, jour d'arrivée et de départ compris, limitées aux dates du voyage. */
export function escaleDates(dates: string[], from: string | null, to: string | null): string[] | null {
  if (!from || !to || from > to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const list = dates.filter((d) => d >= from && d <= to);
  return list.length ? list : null;
}

export interface ToSchedule {
  place: Place;
  /** Idée (activité sans date) déjà créée pour ce lieu : on la déplace plutôt que d'en créer une autre. */
  idea: Activity | null;
}

/**
 * Lieux de la ville pas encore programmés (aucune activité datée) : ce qu'il reste à placer dans l'escale.
 * Favoris d'abord, puis ordre alphabétique. Les hébergements sont exclus (déjà affichés chaque jour).
 */
export function placesToSchedule(city: string, places: Iterable<Place>, activities: Activity[]): ToSchedule[] {
  const c = cityKey(city);
  const live = activities.filter((a) => !a.deleted_at);
  const dated = new Set(live.filter((a) => a.date && a.place_id).map((a) => a.place_id!));
  return [...places]
    .filter((p) => !p.deleted_at && p.category !== "hotel" && cityKey(p.city) === c && !dated.has(p.id))
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name, "fr"))
    .map((place) => ({ place, idea: live.find((a) => !a.date && a.place_id === place.id) ?? null }));
}
