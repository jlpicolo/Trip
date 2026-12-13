"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useId, useState } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useCurrentTrip } from "@/components/app/TripContext";
import { getLocalDb } from "@/lib/db/schema";
import { mySecret } from "@/lib/db/tickets";
import type { SecretTarget } from "@/lib/types/tickets";

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const VISIBILITY = "Visible par vous seul : il n'est envoyé sur aucun autre téléphone et n'est jamais exporté.";

/**
 * Champs « accès en ligne » d'un billet ou d'un document : adresse du site et identifiant (partagés avec le
 * groupe), mot de passe personnel. Le mot de passe ne passe pas par le brouillon du formulaire : une saisie
 * abandonnée ne reste pas sur l'appareil. `onPassword(undefined)` = champ non modifié.
 */
export function SiteAccessFields({ url, login, onUrl, onLogin, onPassword, errors, target, urlLabel = "Adresse du site", urlRequired }: {
  url: string;
  login: string;
  onUrl: (v: string) => void;
  onLogin: (v: string) => void;
  onPassword: (v: string | undefined) => void;
  errors: Record<string, string>;
  /** Billet ou document existant (pour retrouver le mot de passe déjà enregistré). */
  target?: SecretTarget;
  urlLabel?: string;
  urlRequired?: boolean;
}) {
  const { trip, userId } = useCurrentTrip();
  const saved = useLiveQuery(async () => (target ? (await mySecret(getLocalDb(), trip.id, userId, target))?.password ?? "" : ""),
    [trip.id, userId, target && JSON.stringify(target)]);
  const [typed, setTyped] = useState<string | undefined>(undefined);
  const [shown, setShown] = useState(false);
  const id = useId();
  const value = typed ?? saved ?? "";
  return (
    <>
      <Field label={urlLabel} type="url" inputMode="url" value={url} onChange={(e) => onUrl(e.target.value)} error={errors.url ?? errors.booking_url}
        placeholder="https://…" hint={urlRequired ? undefined : "Facultatif : site de la compagnie, de la réservation…"} />
      <Field label="Identifiant" value={login} onChange={(e) => onLogin(e.target.value)} error={errors.login} maxLength={200}
        autoComplete="off" autoCapitalize="none" spellCheck={false} hint="Email ou nom d'utilisateur du site, visible par le groupe." />
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium text-dim">Mot de passe (personnel)</label>
        <div className="flex gap-2">
          <input id={id} type={shown ? "text" : "password"} value={value} maxLength={500} autoComplete="new-password" spellCheck={false}
            onChange={(e) => { setTyped(e.target.value); onPassword(e.target.value); }} aria-describedby={`${id}-msg`}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-elev px-3 text-ink" />
          <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown}
            className="min-h-11 shrink-0 rounded-xl border border-line-strong px-3 text-sm font-semibold hover:bg-elev">
            {shown ? "Masquer" : "Afficher"}
          </button>
        </div>
        <p id={`${id}-msg`} className="text-xs text-mute">{VISIBILITY}</p>
      </div>
    </>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={label} onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      } catch {
        // Presse-papiers refusé : la valeur reste lisible à l'écran.
      }
    }} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-line-strong px-3 text-sm font-semibold hover:bg-elev">
      <Icon name={done ? "check" : "copy"} size={16} /> {done ? "Copié" : "Copier"}
    </button>
  );
}

/** Accès en ligne d'un billet ou d'un document, dans sa fiche. */
export function SiteAccessView({ url, login, target, siteLabel = "Ouvrir le site" }: { url: string | null; login?: string | null; target: SecretTarget; siteLabel?: string }) {
  const { trip, userId } = useCurrentTrip();
  const secret = useLiveQuery(() => mySecret(getLocalDb(), trip.id, userId, target), [trip.id, userId, JSON.stringify(target)]);
  const [shown, setShown] = useState(false);
  if (!url && !login && !secret) return null;
  return (
    <section aria-label="Accès en ligne" className="flex flex-col gap-2 rounded-2xl border border-line bg-elev p-3">
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-sakura">
          <Icon name="external" size={18} className="shrink-0" />
          <span className="min-w-0">{siteLabel} <span className="block truncate text-xs font-normal text-dim">{hostOf(url)}</span></span>
        </a>
      )}
      {login && (
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-sm"><span className="text-dim">Identifiant : </span><span className="break-all font-semibold">{login}</span></span>
          <CopyButton value={login} label="Copier l'identifiant" />
        </div>
      )}
      {secret && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 text-sm">
              <span className="text-dim">Mot de passe : </span>
              <span className="break-all font-mono font-semibold">{shown ? secret.password : "••••••••"}</span>
            </span>
            <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown}
              className="min-h-10 shrink-0 rounded-xl border border-line-strong px-3 text-sm font-semibold hover:bg-elev">{shown ? "Masquer" : "Afficher"}</button>
            <CopyButton value={secret.password} label="Copier le mot de passe" />
          </div>
          <p className="text-xs text-mute">{VISIBILITY}</p>
        </div>
      )}
    </section>
  );
}
