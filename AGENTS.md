<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# Japan Trip — Règles agent

Spécification produit : le prompt initial du projet (résumé dans `docs/ARCHITECTURE.md`).
Architecture détaillée : [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).
Conventions reprises du projet One for All : [docs/REPRISE-ONE-FOR-ALL.md](./docs/REPRISE-ONE-FOR-ALL.md).

Stack : Next.js **16.4** (App Router, Turbopack) · React **19.3** · TypeScript strict · Tailwind CSS **4**
· Supabase (Postgres + RLS, Auth, Storage) · Dexie (IndexedDB) · MapLibre GL 6 (tuiles OpenFreeMap).

## Pièges Next.js 16

1. `middleware.ts` est renommé **`proxy.ts`**, à la racine du dépôt.
2. `cookies()` et `headers()` sont **async**.
3. `next.config.ts` en ESM natif (`export default`).
4. Tailwind 4 : thème via `@theme` dans `app/globals.css`, pas de `tailwind.config.js`.
5. **PWA sans plugin** (`next-pwa` et `@ducanh2912/next-pwa` dépendent de Webpack ; on évite toute couche intermédiaire) :
   `app/manifest.ts` + `public/sw.js` écrit à la main + enregistrement client.
6. Un `route.ts` ne peut pas coexister avec un `page.tsx` au même niveau.
7. Cookies de session `SameSite=lax`.
8. `next lint` n'existe plus : `eslint` directement.
9. React 19 Strict Mode : double montage en dev, les `useEffect` doivent être idempotents.

## Règles produit (non négociables)

- Aucune donnée fictive affichée comme réelle ; état vide + bouton d'ajout explicite.
- Aucun bouton décoratif sans fonctionnalité.
- Ne jamais simuler une synchronisation, une API ou une disponibilité hors ligne.
- Un temps de trajet, un taux de change ancien ou une estimation est toujours libellé comme tel.
- Une fonctionnalité n'est terminée que testée.

## Conventions

- Tout le texte UI en français ; messages d'erreur compréhensibles.
- Commentaires : uniquement le POURQUOI non évident, jamais la paraphrase du code.
- Types partagés dans `lib/types/<domaine>.ts` ; schémas zod dans `lib/validation/`.
- Les composants ne lisent jamais le réseau : lecture/écriture via `lib/db/<domaine>.ts` (IndexedDB),
  le réseau passe exclusivement par `lib/sync/` — seule exception : les services externes en ligne
  uniquement (recherche de lieux `lib/geocoding.ts`, taux de change, gares `lib/transit.ts`), qui signalent clairement
  le hors ligne.
- Parcours : lignes droites toujours libellées « à vol d'oiseau » ; aucun temps de trajet calculé (Google Maps pour cela).
- Identifiants : `crypto.randomUUID()` (UUID requis par Postgres) ; journées : UUID v5 déterministe.
- Argent : entiers en unités mineures ; formatage via `lib/formatters.ts` (`Intl.NumberFormat`).
- Composants UI dans `components/ui/*`, sobres ; icônes en SVG inline (pas de bibliothèque d'icônes),
  animations en CSS uniquement.
- Un seul Drawer par page, contrôlé par état. Le Drawer est rendu par portail dans `<body>` : ne pas
  revenir à un rendu en place (un ancêtre avec `transform` casse `position: fixed`).
- Couleur du fond de page : jeton `canvas` (`bg-canvas`). Ne jamais nommer un jeton de couleur comme une
  taille Tailwind (`base`, `sm`, `lg`…) : `text-base` deviendrait aussi une couleur.
- Règles CSS globales (éléments HTML) **dans `@layer base`** : hors couche, elles battent toutes les classes
  utilitaires Tailwind (bug corrigé : couleur des boutons ignorée).
- Typographie : titres `h1`/`h2` en Shippori Mincho (`font-display`), texte en Zen Kaku Gothic (`font-sans`),
  polices embarquées par `next/font`. Palette « Nuit de Tokyo » : jetons `coral`, `sakura`, `night`, `teal`, `sun`.
- Animations CSS d'apparition en `animation-fill-mode: backwards` (jamais `both`/`forwards` avec transform).
- Champs numériques : `inputMode="decimal"` + saisie tamponnée (validation au blur).
- Formulaires : état via `useDraft(draftKey, initial)` (brouillon repris à la réouverture, `draft.done()` après
  enregistrement) + `<DraftNotice>` ; champs secondaires dans `<MoreDetails>` (formulaire tenant sur un écran).
- Participants d'une activité (`traveler_ids`, vide = tout le groupe) : toujours via `lib/participants.ts`.
- Mots de passe des accès en ligne : uniquement dans `personal_secrets` (lecture par le propriétaire seul, RLS), via
  `mySecret` / `saveMySecret` ; jamais dans un brouillon, un export, l'historique ou une table lue par le groupe.
- Escales et nuits : déduites des hébergements (`stopoversFromStays`), jamais de `trip.destinations` quand des
  hébergements existent ; une nuit en transport (`transitNights`) n'est pas « sans hébergement ».
- `AGENTS.md` et `docs/ARCHITECTURE.md` sont mis à jour en même temps que le code, phase par phase.
- La synchro automatique passe par `createSyncScheduler` (`lib/sync/scheduler.ts`) : ne pas réintroduire
  de déclencheurs ad hoc.
- Toute écriture de données de voyage passe par `getEngine().insert/update/remove` (jamais d'écriture
  directe dans Supabase ni dans Dexie depuis un composant).
- Les listes affichées filtrent `deleted_at` (suppressions logiques conservées localement).
- Fichiers des documents : toujours via `lib/db/tickets.ts` (ajout) et `lib/sync/files.ts` (envoi, téléchargement).
  « Disponible hors ligne » = présence du blob dans la table `files`, jamais un drapeau.
- Fichiers tiers chargés par URL fixe (worker MapLibre, WebAssembly zxing) : copiés dans `public/` par
  `scripts/copy-vendor-assets.mjs`, exclus du `proxy.ts`, du lint et de Git ; jamais chargés depuis un CDN.
- Service worker : modifier `scripts/sw.template.js` (jamais `public/sw.js`, généré). Supabase, `/api`, `/auth` et les
  requêtes RSC ne doivent jamais être mis en cache.
- Aucun iPhone dans le groupe : ne pas ajouter de contournements spécifiques iOS/Safari.
- Budget : calculs uniquement dans `lib/budget/*` (purs, testés) ; jamais de flottant pour un montant stocké ;
  toute dépense en devise étrangère fige son taux.
- Nouveau service externe appelé par le navigateur : l'ajouter à la CSP (`connect-src`, `next.config.ts`).
- Couleurs de texte : uniquement les jetons du thème (contraste 4,5:1 vérifié par `tests/e2e/a11y.e2e.mjs`).
- Polices next/font : `preload: false` (polices japonaises découpées en centaines de fichiers).
- Pas de photos dans l'app (décision des voyageurs) : le stockage gratuit est réservé aux billets et confirmations.
- Ne jamais retirer la règle `turbopack.rules["*.css"]` de `next.config.ts` (compilation Tailwind).

## Tests

- `npm test` : tests unitaires (Vitest + fake-indexeddb), dont le moteur de synchro face à un faux serveur.
- `npm run test:integration` : moteur de synchro contre le VRAI Supabase (crée puis supprime 5 comptes).
- `npm run test:e2e` : Chromium, 2 voyageurs (collaboration + planning + carte + billets + hébergements + carnet + accueil + hors ligne + budget + import + parcours + qui y va + ajout rapide + brouillons + accessibilité axe WCAG 2.1 AA),
  absence de débordement horizontal. App démarrée en **production** sur :3000 (`npm run build && npm start`) :
  le service worker est désactivé en dev. Aides communes : `tests/e2e/helpers.mjs`.
- `npm run db:push:remote` : applique les migrations manquantes sur Supabase (API de gestion).
- `npm run test:db` : migrations + tests SQL (RLS, Storage, synchro). Requiert PostgreSQL (PGHOST…).
- `npm run test:db:remote` : mêmes tests sur le projet Supabase réel (nettoyage automatique).
- `npm run build`, `npm run lint`, `npm run typecheck` avant chaque commit.

## Exploitation

- Inscription publique désactivée : comptes gérés par `npm run travelers` (voir `docs/DEPLOIEMENT.md`).
- Connexion par **nom d'utilisateur** (aucun email visible) : toujours passer par `lib/auth/username.ts`.
- Ne jamais ajouter `SUPABASE_SECRET_KEY` aux variables Vercel ni l'utiliser dans `app/` ou `components/`.
