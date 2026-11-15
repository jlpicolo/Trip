"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { applyDraft, clearDrafts, deleteDraft, DRAFT_MAX_AGE_MS, readDraft, writeDraft } from "@/lib/drafts";

export interface DraftControls {
  /** Date du brouillon repris à l'ouverture, sinon null. */
  restoredAt: number | null;
  /** Abandonne le brouillon et revient aux valeurs d'origine. */
  discard: () => void;
  /** À appeler après un enregistrement réussi. */
  done: () => void;
}

/**
 * État d'un formulaire conservé en brouillon : sauvegardé pendant la saisie et à la fermeture, repris à la
 * réouverture. Sans `key`, se comporte comme un simple useState.
 */
export function useDraft<T extends object>(key: string | undefined, initial: T): [T, Dispatch<SetStateAction<T>>, DraftControls] {
  const [start] = useState(() => {
    if (!key) return { value: initial, restored: null };
    clearDrafts({ olderThan: Date.now() - DRAFT_MAX_AGE_MS });
    return applyDraft(initial, readDraft(key));
  });
  const [v, setV] = useState<T>(start.value);
  const [restoredAt, setRestoredAt] = useState<number | null>(start.restored?.savedAt ?? null);
  const latest = useRef({ v, finished: false });

  useEffect(() => {
    latest.current.v = v;
    if (!key || latest.current.finished) return;
    const t = setTimeout(() => writeDraft(key, initial, v), 400);
    return () => clearTimeout(t);
    // `initial` est figé à l'ouverture du formulaire (la clé React du formulaire change avec la fiche).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, v]);

  // Fermeture de la fenêtre avant la fin du délai : on enregistre tout de suite.
  useEffect(() => {
    const cur = latest.current;
    return () => {
      if (key && !cur.finished) writeDraft(key, initial, cur.v);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const controls: DraftControls = {
    restoredAt,
    discard: () => {
      if (key) deleteDraft(key);
      setV(initial);
      setRestoredAt(null);
    },
    done: () => {
      latest.current.finished = true;
      if (key) deleteDraft(key);
    },
  };
  return [v, setV, controls];
}
