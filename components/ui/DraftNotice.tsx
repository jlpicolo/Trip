"use client";

import type { DraftControls } from "@/hooks/useDraft";

const fmt = (t: number) => {
  const d = new Date(t);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return today ? `aujourd'hui à ${time}` : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} à ${time}`;
};

/** Signale qu'une saisie précédente a été reprise, avec la possibilité de repartir de zéro. */
export function DraftNotice({ draft }: { draft: DraftControls }) {
  if (!draft.restoredAt) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-sun/40 bg-sun/10 px-3 py-2 text-sm text-ink">
      <span className="min-w-0 flex-1">Brouillon repris (saisi {fmt(draft.restoredAt)}), pas encore enregistré.</span>
      <button type="button" onClick={draft.discard} className="min-h-10 rounded-xl border border-line-strong px-3 font-semibold hover:bg-elev">
        Effacer le brouillon
      </button>
    </div>
  );
}
