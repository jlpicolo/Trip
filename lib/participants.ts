/**
 * « Qui y va ? » : un planning commun, chaque activité a ses participants. Liste vide = tout le groupe.
 * « Mon parcours » ne montre que mes activités ; « copier le parcours de Laurie » m'ajoute aux siennes
 * (pas de doublon : une modification d'horaire profite à tous ceux qui y vont).
 */
export interface WithTravelers {
  id: string;
  date: string | null;
  traveler_ids?: string[] | null;
  deleted_at?: string | null;
}

const ids = (a: WithTravelers) => a.traveler_ids ?? [];

export const goes = (a: WithTravelers, userId: string) => ids(a).length === 0 || ids(a).includes(userId);

/** Tous les membres cochés = tout le groupe : stocké comme liste vide (un futur membre en fera partie). */
export function normalizeTravelers(list: string[], members: string[]): string[] {
  const set = [...new Set(list)];
  return members.length > 0 && members.every((m) => set.includes(m)) ? [] : set;
}

/** Nouvelle liste si `userId` rejoint l'activité ; null s'il en fait déjà partie. */
export function joinTravelers(a: WithTravelers, userId: string, members: string[]): string[] | null {
  if (goes(a, userId)) return null;
  return normalizeTravelers([...ids(a), userId], members);
}

/**
 * Nouvelle liste si `userId` n'y va plus ; null s'il n'en faisait pas partie, ou s'il était le dernier
 * participant (une activité sans personne se supprime, elle ne devient pas « tout le groupe »).
 */
export function leaveTravelers(a: WithTravelers, userId: string, members: string[]): string[] | null {
  if (!goes(a, userId)) return null;
  const current = ids(a).length === 0 ? members : ids(a);
  const next = current.filter((x) => x !== userId);
  return next.length === 0 ? null : normalizeTravelers(next, members);
}

/** Activités de `fromId` (sur une journée, ou tout le voyage) que `userId` doit rejoindre pour suivre son parcours. */
export function copyParcours<T extends WithTravelers>(activities: T[], fromId: string, userId: string, members: string[], date?: string):
  { activity: T; traveler_ids: string[] }[] {
  return activities
    .filter((a) => !a.deleted_at && a.date && (!date || a.date === date) && goes(a, fromId))
    .flatMap((a) => {
      const next = joinTravelers(a, userId, members);
      return next ? [{ activity: a, traveler_ids: next }] : [];
    });
}
