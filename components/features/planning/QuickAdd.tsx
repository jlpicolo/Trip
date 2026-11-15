"use client";

import { useId, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { parseQuickAdd, type QuickAdd as Parsed } from "@/lib/quick-add";
import type { Place } from "@/lib/types/planning";

const timeLabel = (q: Parsed) => (q.start_time ? `${q.start_time}${q.end_time ? `–${q.end_time}` : ""} · ` : "");

/**
 * Saisie en une ligne dans une journée : Entrée ajoute et laisse le champ ouvert pour enchaîner.
 * « Formulaire complet » reprend le texte déjà tapé.
 */
export function QuickAdd({ dayTitle, places, onAdd, onFull, onClose }: {
  dayTitle: string;
  places: Map<string, Place>;
  onAdd: (q: Parsed) => Promise<void>;
  onFull: (q: Parsed | null) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  // null = choix automatique ; "none" = sans lieu ; sinon id du lieu choisi parmi les possibilités.
  const [choice, setChoice] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseQuickAdd(text, places.values()), [text, places]);
  const chosen = parsed && (choice === "none" ? null : choice ? places.get(choice) ?? null : parsed.place);
  const final = parsed ? { ...parsed, place: chosen ?? null } : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!final || busy) return;
    setBusy(true);
    try {
      await onAdd(final);
      setStatus(`Ajouté : ${timeLabel(final)}${final.title}`);
      setText("");
      setChoice(null);
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-2 rounded-2xl border border-sakura/40 bg-card p-3"
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <label className="text-sm font-semibold" htmlFor={id}>Ajouter au {dayTitle.toLowerCase()}</label>
      <div className="flex gap-2">
        <input id={id} autoFocus value={text} onChange={(e) => { setText(e.target.value); setChoice(null); }}
          placeholder="10:30 Fushimi Inari" autoComplete="off" enterKeyHint="done" maxLength={180}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-canvas px-3 text-ink placeholder:text-mute" />
        <button type="submit" disabled={!final || busy}
          className="min-h-11 shrink-0 rounded-xl bg-coral px-4 font-semibold text-on-accent disabled:opacity-50">Ajouter</button>
      </div>
      {parsed && (
        <div className="flex flex-col gap-1.5 text-sm text-dim" data-testid="quick-preview">
          <span>
            <span className="font-semibold text-ink">{timeLabel(parsed)}{parsed.title}</span>
            {" · "}
            {chosen ? <>lieu de la carte : <strong className="text-ink">{chosen.name}</strong></>
              : parsed.candidates.length > 0 && choice !== "none" ? "plusieurs lieux possibles :" : "sans lieu"}
          </span>
          {parsed.candidates.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lieu de la carte">
              {parsed.candidates.map((p) => (
                <button key={p.id} type="button" aria-pressed={choice === p.id} onClick={() => setChoice(p.id)}
                  className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${choice === p.id ? "border-transparent bg-teal text-on-accent" : "border-line-strong text-ink"}`}>
                  {p.name}{p.city ? ` (${p.city})` : ""}
                </button>
              ))}
              <button type="button" aria-pressed={choice === "none"} onClick={() => setChoice("none")}
                className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${choice === "none" ? "border-transparent bg-teal text-on-accent" : "border-line-strong text-ink"}`}>
                Sans lieu
              </button>
            </div>
          )}
          {!parsed.candidates.length && parsed.place && (
            <button type="button" onClick={() => setChoice(choice === "none" ? null : "none")} className="self-start text-xs font-semibold text-sakura">
              {choice === "none" ? "Rattacher ce lieu" : "Ne pas rattacher de lieu"}
            </button>
          )}
        </div>
      )}
      <p role="status" className="text-xs text-teal">{status}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-xs text-mute">Heure facultative (10:30, 10h, 9h-11h). Entrée pour ajouter et continuer.</span>
        <span className="flex gap-1">
          <button type="button" onClick={() => onFull(final)} className="min-h-10 rounded-full px-3 font-semibold text-sakura hover:bg-sakura-soft">
            Formulaire complet
          </button>
          <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 font-semibold text-dim hover:bg-elev">
            <Icon name="close" size={16} className="inline" /> Fermer
          </button>
        </span>
      </div>
    </form>
  );
}
