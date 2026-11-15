"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

const filled = (x: unknown) => (Array.isArray(x) ? x.length > 0 : x != null && String(x).trim() !== "");

/**
 * Champs secondaires repliés : le formulaire tient sur un écran. La section s'ouvre d'elle-même quand un
 * de ses champs est en erreur, et à l'ouverture d'une fiche dont ces champs sont déjà remplis.
 */
export function MoreDetails<T extends object>({ fields, values, errors, summary, openInitially, children }: {
  fields: (keyof T & string)[];
  values: T;
  errors: Record<string, string>;
  /** Ce qu'on trouve dans la section, ex. « compagnie, places, réservation ». */
  summary: string;
  openInitially?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const count = fields.filter((f) => filled((values as Record<string, unknown>)[f])).length;
  const [open, setOpen] = useState(openInitially ?? count > 0);
  const forced = fields.some((f) => errors[f]);
  const shown = open || forced;
  return (
    <div className="flex flex-col gap-4">
      <button type="button" aria-expanded={shown} aria-controls={id} onClick={() => setOpen(!shown)}
        className="flex min-h-11 items-center gap-2 rounded-xl border border-line-strong px-3 text-left text-sm font-semibold text-ink hover:bg-elev">
        <Icon name="chevron" size={16} className={`shrink-0 transition-transform ${shown ? "rotate-90" : ""}`} />
        <span className="min-w-0 flex-1">
          {shown ? "Moins de détails" : "Plus de détails"} <span className="font-normal text-dim">· {summary}</span>
        </span>
        {count > 0 && <span className="shrink-0 text-xs font-normal text-dim">{count} rempli{count > 1 ? "s" : ""}</span>}
      </button>
      <div id={id} hidden={!shown} className="flex flex-col gap-4">{children}</div>
    </div>
  );
}
