import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyDraft, clearDrafts, DRAFT_MAX_AGE_MS, draftKey, readDraft, writeDraft } from "@/lib/drafts";

class MemoryStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

const g = globalThis as unknown as { window?: { localStorage: MemoryStorage } };
beforeEach(() => { g.window = { localStorage: new MemoryStorage() }; });
afterEach(() => { delete g.window; });

const KEY = draftKey("trip-1", "hebergement", null);

describe("brouillons de formulaires", () => {
  it("clé par voyage, formulaire et fiche", () => {
    expect(KEY).toBe("trip-1:hebergement:nouveau");
    expect(draftKey("t", "trajet", "abc")).toBe("t:trajet:abc");
  });

  it("enregistre une saisie, puis la reprend à l'ouverture suivante", () => {
    const empty = { name: "", city: "", notes: "" };
    writeDraft(KEY, empty, { ...empty, name: "Hotel Gracery", city: "Kyoto" }, 1000);
    const { value, restored } = applyDraft(empty, readDraft(KEY), 2000);
    expect(value).toEqual({ name: "Hotel Gracery", city: "Kyoto", notes: "" });
    expect(restored?.savedAt).toBe(1000);
  });

  it("rien de modifié : aucun brouillon conservé", () => {
    const empty = { name: "" };
    writeDraft(KEY, empty, { name: "x" });
    writeDraft(KEY, empty, { name: "" });
    expect(readDraft(KEY)).toBeNull();
  });

  it("fiche modifiée entre-temps par un autre voyageur : seuls mes champs sont repris", () => {
    const base = { name: "Hotel", phone: "", notes: "" };
    writeDraft(KEY, base, { ...base, notes: "Code porte 1234" }, 1000);
    const nowOnServer = { name: "Hotel Gracery Kyoto", phone: "075 000", notes: "" };
    expect(applyDraft(nowOnServer, readDraft(KEY), 2000).value).toEqual({ name: "Hotel Gracery Kyoto", phone: "075 000", notes: "Code porte 1234" });
  });

  it("valeurs non textuelles (listes) comparées par contenu", () => {
    const base = { traveler_ids: ["a"] };
    writeDraft(KEY, base, { traveler_ids: ["a", "b"] });
    expect(applyDraft({ traveler_ids: ["a"] }, readDraft(KEY)).value.traveler_ids).toEqual(["a", "b"]);
  });

  it("brouillon de plus de 14 jours ignoré", () => {
    writeDraft(KEY, { name: "" }, { name: "vieux" }, 0);
    expect(applyDraft({ name: "" }, readDraft(KEY), DRAFT_MAX_AGE_MS + 1).restored).toBeNull();
  });

  it("déconnexion : tous les brouillons effacés, les autres réglages gardés", () => {
    writeDraft(KEY, { name: "" }, { name: "a" });
    writeDraft(draftKey("trip-1", "trajet", null), { a: "" }, { a: "b" });
    g.window!.localStorage.setItem("jt-theme", "dark");
    clearDrafts();
    expect(readDraft(KEY)).toBeNull();
    expect(g.window!.localStorage.getItem("jt-theme")).toBe("dark");
  });

  it("sans stockage disponible (navigation privée stricte) : aucune erreur", () => {
    delete g.window;
    expect(() => writeDraft(KEY, { a: "" }, { a: "b" })).not.toThrow();
    expect(readDraft(KEY)).toBeNull();
  });
});
