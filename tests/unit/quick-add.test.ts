import { describe, expect, it } from "vitest";
import { matchPlaces, parseQuickAdd } from "@/lib/quick-add";
import type { Place } from "@/lib/types/planning";

const place = (id: string, name: string, city = "Kyoto", deleted = false) => ({ id, name, city, category: "monument", deleted_at: deleted ? "2026-11-01" : null } as unknown as Place);
const PLACES = [place("1", "Fushimi Inari Taisha"), place("2", "Kiyomizu-dera"), place("3", "Nishiki Market"), place("4", "Ichiran Shibuya", "Tokyo"),
  place("5", "Ichiran Namba", "Osaka"), place("6", "Ginkaku-ji", "Kyoto", true)];

describe("ajout rapide en une ligne", () => {
  it("heures sous plusieurs formes", () => {
    expect(parseQuickAdd("10:30 Fushimi", PLACES)).toMatchObject({ start_time: "10:30", end_time: null, title: "Fushimi" });
    expect(parseQuickAdd("10h Musée", PLACES)).toMatchObject({ start_time: "10:00", title: "Musée" });
    expect(parseQuickAdd("9h15 Café", PLACES)).toMatchObject({ start_time: "09:15" });
    expect(parseQuickAdd("9.15 Café", PLACES)).toMatchObject({ start_time: "09:15" });
    expect(parseQuickAdd("9h-11h30 Kiyomizu-dera", PLACES)).toMatchObject({ start_time: "09:00", end_time: "11:30", title: "Kiyomizu-dera" });
    expect(parseQuickAdd("14h à 16h Atelier", PLACES)).toMatchObject({ start_time: "14:00", end_time: "16:00", title: "Atelier" });
  });

  it("pas d'heure inventée : nombre sans séparateur, heure impossible ou fin avant début", () => {
    expect(parseQuickAdd("7 Eleven", PLACES)).toMatchObject({ start_time: null, title: "7 Eleven" });
    expect(parseQuickAdd("25:00 Karaoké", PLACES)).toMatchObject({ start_time: null, title: "25:00 Karaoké" });
    expect(parseQuickAdd("16h-14h Visite", PLACES)).toMatchObject({ start_time: null, title: "16h-14h Visite" });
    expect(parseQuickAdd("Dîner à Pontocho", PLACES)).toMatchObject({ start_time: null, title: "Dîner à Pontocho" });
  });

  it("lieu de la carte : nom identique (sans accents ni casse) ou un seul mot-clé qui correspond", () => {
    expect(parseQuickAdd("kiyomizu dera", PLACES)?.place?.id).toBe("2");
    expect(parseQuickAdd("10:00 Fushimi", PLACES)?.place?.id).toBe("1");
    expect(parseQuickAdd("Déjeuner Nishiki Market", PLACES)?.place?.id).toBe("3");
    expect(parseQuickAdd("Market", PLACES)?.place?.id).toBe("3");
    expect(parseQuickAdd("Bain public", PLACES)?.place).toBeNull();
  });

  it("plusieurs lieux possibles : aucun choix automatique, l'utilisateur choisit", () => {
    const q = parseQuickAdd("Ichiran", PLACES)!;
    expect(q.place).toBeNull();
    expect(q.candidates.map((p) => p.id).sort()).toEqual(["4", "5"]);
  });

  it("lieux supprimés et mots trop courts ignorés ; texte vide refusé", () => {
    expect(matchPlaces("Ginkaku-ji", PLACES).place).toBeNull();
    expect(matchPlaces("ji", PLACES).candidates).toEqual([]);
    expect(parseQuickAdd("   ", PLACES)).toBeNull();
  });
});
