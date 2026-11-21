import { describe, expect, it } from "vitest";
import { escaleDates, placesToSchedule } from "@/lib/escale";
import { stopoversFromStays, transitNights, nightsReport } from "@/lib/stays";
import { preparationStats } from "@/lib/dashboard";
import type { Activity, Place } from "@/lib/types/planning";

const DATES = Array.from({ length: 22 }, (_, i) => `2027-03-${String(9 + i).padStart(2, "0")}`);
// Données réelles du voyage (novembre 2026) : vol Marseille → Osaka le 9, arrivée le 10.
const STAYS = [
  ["Osaka", "2027-03-10", "2027-03-12"], ["Nara", "2027-03-12", "2027-03-13"], ["Kyoto", "2027-03-13", "2027-03-17"],
  ["Kanazawa", "2027-03-17", "2027-03-19"], ["Shibu Onsen", "2027-03-19", "2027-03-21"], ["Matsumoto", "2027-03-21", "2027-03-23"],
  ["Tokyo", "2027-03-23", "2027-03-30"],
].map(([city, check_in_date, check_out_date], i) => ({ id: String(i), city, check_in_date, check_out_date }));
const FLIGHT = { departure_date: "2027-03-09", arrival_date: "2027-03-10" };

describe("nuits en transport", () => {
  it("la nuit du vol (départ le 9, arrivée le 10) n'est ni manquante ni à réserver", () => {
    expect(transitNights([FLIGHT], "2027-03-09", "2027-03-30")).toEqual(["2027-03-09"]);
    const r = nightsReport(STAYS, "2027-03-09", "2027-03-30", [FLIGHT]);
    expect(r.uncovered).toEqual([]);
    expect(r.transit).toEqual(["2027-03-09"]);
    // Sans le vol saisi, la nuit reste signalée (rien n'est deviné).
    expect(nightsReport(STAYS, "2027-03-09", "2027-03-30").uncovered).toEqual(["2027-03-09"]);
  });
  it("compteur de l'accueil : 20 nuits réservées sur 20", () => {
    const r = preparationStats({ dates: DATES, start: "2027-03-09", end: "2027-03-30", activities: [], freeDays: new Set(), stays: STAYS,
      transports: [FLIGHT, { departure_date: "2027-03-20", arrival_date: null }, { ...FLIGHT, deleted_at: "x" }], entries: [], planned: new Set() });
    expect([r.nightsCovered, r.totalNights]).toEqual([20, 20]);
  });
});

describe("escales", () => {
  it("déduites des hébergements, dans l'ordre, avec leurs dates et nuits", () => {
    expect(stopoversFromStays(STAYS).map((e) => [e.city, e.from, e.to, e.nights])).toEqual([
      ["Osaka", "2027-03-10", "2027-03-12", 2], ["Nara", "2027-03-12", "2027-03-13", 1], ["Kyoto", "2027-03-13", "2027-03-17", 4],
      ["Kanazawa", "2027-03-17", "2027-03-19", 2], ["Shibu Onsen", "2027-03-19", "2027-03-21", 2], ["Matsumoto", "2027-03-21", "2027-03-23", 2],
      ["Tokyo", "2027-03-23", "2027-03-30", 7],
    ]);
  });
  it("deux hôtels consécutifs dans la même ville = une escale ; supprimés et sans ville ignorés", () => {
    expect(stopoversFromStays([
      { city: "Tokyo", check_in_date: "2027-03-23", check_out_date: "2027-03-26" },
      { city: "tokyo ", check_in_date: "2027-03-26", check_out_date: "2027-03-30" },
      { city: "Kyoto", check_in_date: "2027-03-13", check_out_date: "2027-03-17", deleted_at: "x" },
      { city: null, check_in_date: "2027-03-10", check_out_date: "2027-03-12" },
    ]).map((e) => [e.city, e.from, e.to, e.nights])).toEqual([["Tokyo", "2027-03-23", "2027-03-30", 7]]);
  });
  it("journées d'une escale (arrivée et départ compris), paramètres invalides refusés", () => {
    expect(escaleDates(DATES, "2027-03-13", "2027-03-17")).toEqual(["2027-03-13", "2027-03-14", "2027-03-15", "2027-03-16", "2027-03-17"]);
    expect(escaleDates(DATES, "2027-03-17", "2027-03-13")).toBeNull();
    expect(escaleDates(DATES, "x", "2027-03-13")).toBeNull();
    expect(escaleDates(DATES, "2028-01-01", "2028-01-03")).toBeNull();
  });
  it("lieux à programmer : ville de l'escale, pas encore datés, favoris d'abord, idée existante réutilisée", () => {
    const p = (id: string, name: string, city: string, extra: Partial<Place> = {}) => ({ id, name, city, category: "monument", is_favorite: false, deleted_at: null, ...extra } as Place);
    const a = (id: string, place_id: string, date: string | null) => ({ id, place_id, date, deleted_at: null } as Activity);
    const places = [p("1", "Kinkaku-ji", "Kyoto"), p("2", "Fushimi Inari", "Kyōto", { is_favorite: true }), p("3", "Gion", "Kyoto"),
      p("4", "Hotel", "Kyoto", { category: "hotel" }), p("5", "Skytree", "Tokyo"), p("6", "Ancien", "Kyoto", { deleted_at: "x" })];
    const r = placesToSchedule("Kyoto", places, [a("x", "3", "2027-03-14"), a("y", "1", null)]);
    expect(r.map((x) => [x.place.name, x.idea?.id ?? null])).toEqual([["Fushimi Inari", null], ["Kinkaku-ji", "y"]]);
  });
});
