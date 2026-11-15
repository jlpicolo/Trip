import { describe, expect, it } from "vitest";
import { copyParcours, goes, joinTravelers, leaveTravelers, normalizeTravelers } from "@/lib/participants";

const M = ["alice", "bruno", "chloe", "david"];
const act = (id: string, date: string | null, traveler_ids: string[] = [], deleted_at: string | null = null) => ({ id, date, traveler_ids, deleted_at });

describe("Qui y va ?", () => {
  it("liste vide = tout le groupe ; anciennes activités sans colonne = tout le groupe", () => {
    expect(goes(act("1", "2027-03-10"), "chloe")).toBe(true);
    expect(goes({ id: "x", date: null }, "chloe")).toBe(true);
    expect(goes(act("1", "2027-03-10", ["alice"]), "chloe")).toBe(false);
  });

  it("tout le monde coché = tout le groupe (liste vide), doublons retirés", () => {
    expect(normalizeTravelers(["alice", "bruno", "chloe", "david"], M)).toEqual([]);
    expect(normalizeTravelers(["alice", "alice", "bruno"], M)).toEqual(["alice", "bruno"]);
  });

  it("rejoindre et quitter une activité", () => {
    expect(joinTravelers(act("1", "d", ["alice"]), "bruno", M)).toEqual(["alice", "bruno"]);
    expect(joinTravelers(act("1", "d", []), "bruno", M)).toBeNull();
    expect(joinTravelers(act("1", "d", ["alice", "bruno", "chloe"]), "david", M)).toEqual([]);
    expect(leaveTravelers(act("1", "d", []), "david", M)).toEqual(["alice", "bruno", "chloe"]);
    expect(leaveTravelers(act("1", "d", ["alice", "bruno"]), "bruno", M)).toEqual(["alice"]);
    expect(leaveTravelers(act("1", "d", ["alice"]), "bruno", M)).toBeNull();
    // Dernier participant : on ne transforme pas l'activité en « tout le groupe ».
    expect(leaveTravelers(act("1", "d", ["alice"]), "alice", M)).toBeNull();
  });

  it("copier le parcours de quelqu'un : seulement ses activités datées où je ne suis pas, sur un jour ou tout le voyage", () => {
    const list = [
      act("a", "2027-03-10", ["alice"]),          // Alice seule → je la rejoins
      act("b", "2027-03-10", []),                 // tout le groupe → j'y suis déjà
      act("c", "2027-03-10", ["bruno"]),          // pas Alice → ignorée
      act("d", "2027-03-11", ["alice", "chloe"]), // autre jour
      act("e", null, ["alice"]),                  // idée sans date → ignorée
      act("f", "2027-03-11", ["alice"], "2026-11-01"), // supprimée
    ];
    expect(copyParcours(list, "alice", "david", M).map((x) => [x.activity.id, x.traveler_ids]))
      .toEqual([["a", ["alice", "david"]], ["d", ["alice", "chloe", "david"]]]);
    expect(copyParcours(list, "alice", "david", M, "2027-03-11").map((x) => x.activity.id)).toEqual(["d"]);
  });
});
