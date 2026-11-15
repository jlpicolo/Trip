/**
 * Brouillons de formulaires : ce qui a été saisi survit à la fermeture de la fenêtre (ou de l'app).
 * Stockés sur l'appareil seulement (localStorage), effacés après enregistrement, à la déconnexion et
 * au changement de compte (comme la base locale), et oubliés après 14 jours.
 */
const PREFIX = "jt-draft:";
export const DRAFT_MAX_AGE_MS = 14 * 24 * 3600 * 1000;

export type DraftValues = Record<string, unknown>;

export interface StoredDraft {
  /** Valeurs du formulaire à l'ouverture : permet de ne reprendre que les champs modifiés. */
  base: DraftValues;
  value: DraftValues;
  savedAt: number;
}

export const draftKey = (tripId: string, form: string, id?: string | null) => `${tripId}:${form}:${id ?? "nouveau"}`;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function changedFields(base: DraftValues, value: DraftValues): string[] {
  return Object.keys(value).filter((k) => !same(base[k], value[k]));
}

/**
 * Reprise d'un brouillon : seuls les champs modifiés par l'utilisateur sont réappliqués, sur les valeurs
 * actuelles. Si la fiche a été modifiée entre-temps par un autre voyageur, ses changements sur les autres
 * champs sont donc conservés.
 */
export function applyDraft<T extends object>(initial: T, draft: StoredDraft | null, now = Date.now()): { value: T; restored: StoredDraft | null } {
  if (!draft || now - draft.savedAt > DRAFT_MAX_AGE_MS) return { value: initial, restored: null };
  const fields = changedFields(draft.base, draft.value).filter((k) => k in initial);
  if (fields.length === 0) return { value: initial, restored: null };
  const value = { ...initial };
  for (const k of fields) (value as DraftValues)[k] = draft.value[k];
  return { value, restored: draft };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readDraft(key: string): StoredDraft | null {
  try {
    const raw = storage()?.getItem(PREFIX + key);
    const d = raw ? (JSON.parse(raw) as StoredDraft) : null;
    return d && typeof d.savedAt === "number" && d.value && d.base ? d : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, base: object, value: object, now = Date.now()): void {
  const s = storage();
  if (!s) return;
  try {
    if (changedFields(base as DraftValues, value as DraftValues).length === 0) s.removeItem(PREFIX + key);
    else s.setItem(PREFIX + key, JSON.stringify({ base, value, savedAt: now }));
  } catch {
    // Stockage plein ou refusé : le brouillon n'est simplement pas conservé.
  }
}

export function deleteDraft(key: string): void {
  try {
    storage()?.removeItem(PREFIX + key);
  } catch {
    // ignoré
  }
}

/** À la déconnexion / au changement de compte, et ménage des brouillons trop anciens. */
export function clearDrafts({ olderThan }: { olderThan?: number } = {}): void {
  const s = storage();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  for (const k of keys) {
    if (olderThan == null) s.removeItem(k);
    else {
      const d = readDraft(k.slice(PREFIX.length));
      if (!d || d.savedAt < olderThan) s.removeItem(k);
    }
  }
}
