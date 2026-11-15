import type { Place } from "@/lib/types/planning";

/**
 * Ajout rapide en une ligne : « 10:30 Fushimi Inari », « 9h-11h30 Kiyomizu-dera », « Dîner à Pontocho ».
 * L'heure est lue au début (séparateur obligatoire : « 10:30 », « 10h », « 9h15 », « 10.30 ») pour ne pas
 * confondre avec un nom (« 7 Eleven »). Le lieu de la carte n'est rattaché que s'il est trouvé sans ambiguïté.
 */
export interface QuickAdd {
  title: string;
  start_time: string | null;
  end_time: string | null;
  /** Lieu de la carte rattaché automatiquement (nom identique, ou un seul lieu qui correspond). */
  place: Place | null;
  /** Plusieurs lieux possibles : l'utilisateur choisit. */
  candidates: Place[];
}

const TIME = String.raw`(\d{1,2})(?:[:.h](\d{2})|h)`;
const RE = new RegExp(String.raw`^${TIME}(?:\s*(?:-|–|à)\s*${TIME})?\s+(.+)$`, "i");

const hhmm = (h: string, m?: string) => {
  const hour = Number(h);
  const min = Number(m ?? 0);
  return hour <= 23 && min <= 59 ? `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
};

export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9぀-ヿ一-鿿]+/g, " ").trim();

export function matchPlaces(title: string, places: Iterable<Place>): { place: Place | null; candidates: Place[] } {
  const q = fold(title);
  if (q.length < 3) return { place: null, candidates: [] };
  const list = [...places].filter((p) => !p.deleted_at);
  const exact = list.filter((p) => fold(p.name) === q);
  if (exact.length === 1) return { place: exact[0], candidates: [] };
  if (exact.length > 1) return { place: null, candidates: exact.slice(0, 4) };
  // Correspondance partielle par mots entiers (« Fushimi » → « Fushimi Inari Taisha »), dans les deux sens.
  const words = (s: string) => ` ${s} `;
  const partial = list.filter((p) => {
    const n = fold(p.name);
    return n.length >= 3 && (words(n).includes(words(q)) || words(q).includes(words(n)));
  });
  if (partial.length === 1) return { place: partial[0], candidates: [] };
  return { place: null, candidates: partial.slice(0, 4) };
}

export function parseQuickAdd(text: string, places: Iterable<Place>): QuickAdd | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t) return null;
  let start: string | null = null;
  let end: string | null = null;
  let title = t;
  const m = RE.exec(t);
  if (m) {
    const s = hhmm(m[1], m[2]);
    const e = m[3] ? hhmm(m[3], m[4]) : null;
    if (s && (!m[3] || (e && e > s))) {
      start = s;
      end = e;
      title = m[5].trim();
    }
  }
  if (!title || title.length > 160) return null;
  return { title, start_time: start, end_time: end, ...matchPlaces(title, places) };
}
