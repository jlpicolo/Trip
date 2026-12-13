import type { LocalDb } from "./schema";
import type { SyncEngine } from "@/lib/sync/engine";
import { sha256Hex } from "@/lib/sync/files";
import { newId } from "@/lib/ids";
import { detectMime, sortTransports, storagePathFor } from "@/lib/tickets";
import { MAX_FILE_BYTES, type PersonalSecret, type SecretTarget, type Transport, type TripDocument } from "@/lib/types/tickets";
import type { DocumentPatch } from "@/lib/validation/document";
import type { TransportPatch } from "@/lib/validation/transport";

export async function transportsOfTrip(db: LocalDb, tripId: string): Promise<Transport[]> {
  const rows = (await db.data("transports").where("trip_id").equals(tripId).toArray()) as Transport[];
  return sortTransports(rows.filter((t) => !t.deleted_at));
}

export async function documentsOfTrip(db: LocalDb, tripId: string): Promise<TripDocument[]> {
  const rows = (await db.data("documents").where("trip_id").equals(tripId).toArray()) as TripDocument[];
  return rows.filter((d) => !d.deleted_at).sort((a, b) => a.title.localeCompare(b.title, "fr"));
}

/** Identifiants des documents dont le fichier est réellement présent sur l'appareil. */
export async function localFileIds(db: LocalDb, ids: string[]): Promise<Set<string>> {
  return new Set(await db.files.where("document_id").anyOf(ids).primaryKeys());
}

export async function pendingUploadIds(db: LocalDb, tripId: string): Promise<Map<string, string | null>> {
  const rows = await db.uploads.where("trip_id").equals(tripId).toArray();
  return new Map(rows.map((u) => [u.document_id, u.last_error]));
}

export async function saveTransport(engine: SyncEngine, tripId: string, patch: TransportPatch, existing?: Transport) {
  if (existing) {
    await engine.update("transports", existing.id, patch);
    return existing.id;
  }
  return engine.insert("transports", { ...patch, trip_id: tripId });
}

/** Supprime un trajet ; ses billets restent dans les documents, détachés. */
export async function deleteTransport(engine: SyncEngine, db: LocalDb, transport: Transport) {
  const docs = (await documentsOfTrip(db, transport.trip_id)).filter((d) => d.transport_id === transport.id);
  for (const d of docs) await engine.update("documents", d.id, { transport_id: null });
  await engine.remove("transports", transport.id);
}

/** Lien ou code : aucune donnée binaire, la fiche suffit. */
export async function saveDocument(engine: SyncEngine, tripId: string, patch: DocumentPatch, existing?: TripDocument) {
  if (existing) {
    // Le type d'un document ne change pas (un fichier envoyé resterait orphelin).
    const { kind: _kind, ...rest } = patch;
    void _kind;
    await engine.update("documents", existing.id, existing.kind === "file" ? { ...rest, url: null, code_value: null, code_format: null } : rest);
    return existing.id;
  }
  if (patch.kind === "file") throw new Error("Choisissez un fichier.");
  return engine.insert("documents", { ...patch, trip_id: tripId });
}

export function checkFile(file: { name: string; type: string; size: number }): string {
  const mime = detectMime(file);
  if (!mime) throw new Error("Format non pris en charge : PDF, JPEG, PNG, WebP ou HEIC uniquement.");
  if (file.size === 0) throw new Error("Ce fichier est vide.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Fichier trop lourd : 25 Mo maximum.");
  return mime;
}

/**
 * Ajoute un document fichier : le fichier est d'abord conservé sur l'appareil (consultable
 * tout de suite, même hors ligne), puis envoyé au stockage du voyage à la synchro suivante.
 */
export async function addFileDocument(engine: SyncEngine, db: LocalDb, tripId: string, patch: DocumentPatch, file: File) {
  const mime = checkFile(file);
  const id = newId();
  const sha256 = await sha256Hex(file);
  const storage_path = storagePathFor(tripId, id, file.name);
  const blob = file.type === mime ? file : new Blob([file], { type: mime });
  await db.transaction("rw", [db.files, db.uploads], async () => {
    await db.files.put({ document_id: id, blob, sha256, saved_at: new Date().toISOString() });
    await db.uploads.put({ document_id: id, trip_id: tripId, storage_path, mime_type: mime, attempts: 0, last_error: null });
  });
  await engine.insert("documents", {
    ...patch, id, trip_id: tripId, kind: "file", url: null, code_value: null, code_format: null,
    storage_path, mime_type: mime, size_bytes: file.size, sha256,
  });
  return id;
}

/** Suppression logique (restaurable) ; le fichier local et un envoi en attente sont abandonnés. */
export async function deleteDocument(engine: SyncEngine, db: LocalDb, doc: TripDocument) {
  await engine.remove("documents", doc.id);
  await db.transaction("rw", [db.files, db.uploads], async () => {
    await db.uploads.delete(doc.id);
    await db.files.delete(doc.id);
  });
}

const targetOf = (s: PersonalSecret) => s.document_id ?? s.transport_id;
const targetId = (t: SecretTarget) => ("document_id" in t ? t.document_id : t.transport_id);

/** Mot de passe enregistré par l'utilisateur pour ce billet ou ce document (les autres n'en reçoivent aucun). */
export async function mySecret(db: LocalDb, tripId: string, userId: string, target: SecretTarget): Promise<PersonalSecret | undefined> {
  const rows = (await db.data("personal_secrets").where("trip_id").equals(tripId).toArray()) as PersonalSecret[];
  return rows.find((s) => !s.deleted_at && s.owner_id === userId && targetOf(s) === targetId(target));
}

/**
 * Enregistre, modifie ou retire (texte vide) le mot de passe personnel d'un accès en ligne.
 * `undefined` = champ non touché : rien n'est fait.
 */
export async function saveMySecret(engine: SyncEngine, db: LocalDb, tripId: string, userId: string, target: SecretTarget, password: string | undefined) {
  if (password === undefined) return;
  const existing = await mySecret(db, tripId, userId, target);
  if (!password) {
    if (existing) await engine.remove("personal_secrets", existing.id);
    return;
  }
  if (existing) {
    if (existing.password !== password) await engine.update("personal_secrets", existing.id, { password });
    return;
  }
  await engine.insert("personal_secrets", { trip_id: tripId, owner_id: userId, password, document_id: null, transport_id: null, ...target });
}

/**
 * Image d'origine d'un code (découpée dans la capture importée) : affichée à la place du code redessiné,
 * pour présenter exactement ce qu'a produit l'émetteur. Même circuit que les fichiers : sur l'appareil tout
 * de suite, envoyée au stockage privé à la synchro. `null` retire l'image (contenu du code modifié à la main).
 */
export async function setCodeImage(engine: SyncEngine, db: LocalDb, tripId: string, documentId: string, image: Blob | null) {
  if (!image) {
    await db.transaction("rw", [db.files, db.uploads], async () => {
      await db.files.delete(documentId);
      await db.uploads.delete(documentId);
    });
    await engine.update("documents", documentId, { storage_path: null, mime_type: null, size_bytes: null, sha256: null });
    return;
  }
  const blob = image.type === "image/png" ? image : new Blob([image], { type: "image/png" });
  const sha256 = await sha256Hex(blob);
  const storage_path = storagePathFor(tripId, documentId, `code-${sha256.slice(0, 8)}.png`);
  await db.transaction("rw", [db.files, db.uploads], async () => {
    await db.files.put({ document_id: documentId, blob, sha256, saved_at: new Date().toISOString() });
    await db.uploads.put({ document_id: documentId, trip_id: tripId, storage_path, mime_type: "image/png", attempts: 0, last_error: null });
  });
  await engine.update("documents", documentId, { storage_path, mime_type: "image/png", size_bytes: blob.size, sha256 });
}

/**
 * Après l'enregistrement d'un document « code » : rattache la nouvelle image d'origine, ou retire l'ancienne
 * si le contenu du code a changé sans nouvelle capture (elle ne correspondrait plus).
 */
export async function syncCodeImage(engine: SyncEngine, db: LocalDb, tripId: string, documentId: string,
  patch: DocumentPatch, previous: TripDocument | undefined, image: Blob | null) {
  if (patch.kind !== "code") return;
  if (image) await setCodeImage(engine, db, tripId, documentId, image);
  else if (previous?.storage_path && previous.code_value !== patch.code_value) await setCodeImage(engine, db, tripId, documentId, null);
}
