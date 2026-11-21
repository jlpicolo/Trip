/**
 * Accueil dans Chromium contre le VRAI Supabase : aucun chiffre inventé quand le voyage est vide,
 * puis prochain trajet + billet en un geste, hébergement, préparation, favoris.
 */
import assert from "node:assert/strict";
import { BASE, SHOTS, admin, assertNoHorizontalScroll, cleanup, createTraveler, createTrip, eventually, launch, login, stepper } from "./helpers.mjs";

const users = [];
let trip;
let browser;
try {
  const alice = await createTraveler("Alice");
  users.push(alice);
  trip = await createTrip(users);
  const ins = async (table, row) => {
    const { error } = await admin.from(table).insert({ id: crypto.randomUUID(), trip_id: trip.tripId, ...row });
    if (error) throw new Error(`${table}: ${error.message}`);
  };

  const env = await launch();
  browser = env.browser;
  const a = await (await browser.newContext(env.mobile)).newPage();
  const { step, done } = stepper({ alice: a });
  const prep = (label) => a.getByRole("link", { name: new RegExp(label) });

  await step("voyage vide : compteurs à zéro, aucun contenu inventé", async () => {
    await login(a, alice);
    await a.getByText("Aucun trajet à venir").waitFor();
    await a.getByText("Aucun hébergement à venir").waitFor();
    await prep("Journées prévues").filter({ hasText: /0\s*\/22/ }).waitFor();
    await prep("Nuits réservées").filter({ hasText: /0\s*\/21/ }).waitFor();
    await prep("Incontournables à planifier").filter({ hasText: /0$/ }).waitFor();
    assert.equal(await a.getByRole("heading", { name: "Lieux favoris" }).count(), 0);
  });

  await step("données réelles : prochain trajet, billet en un geste, hôtel, préparation, favoris", async () => {
    const transportId = crypto.randomUUID();
    const { error } = await admin.from("transports").insert({ id: transportId, trip_id: trip.tripId, kind: "plane", carrier: "JAL", reference: "JL46",
      departure_date: "2027-03-09", departure_time: "10:05", departure_name: "Paris", arrival_name: "Osaka" });
    if (error) throw error;
    await ins("documents", { title: "Carte d'embarquement", category: "flight", kind: "code", code_value: "M1ALICE/JL46", code_format: "pdf417", transport_id: transportId });
    await ins("accommodations", { name: "Cross Hotel Osaka", city: "Osaka", check_in_date: "2027-03-09", check_out_date: "2027-03-12", check_in_time: "15:00" });
    await ins("activities", { title: "Dōtonbori", date: "2027-03-09", sort_key: 1024, category: "visit" });
    await ins("journal_entries", { title: "Okonomiyaki Mizuno", category: "food", priority: 1 });
    await ins("places", { name: "Fushimi Inari", category: "monument", lat: 34.9671, lng: 135.7727, is_favorite: true });
    await a.reload();
    await a.getByText("JAL JL46 · Paris → Osaka").waitFor({ timeout: 30_000 });
    await a.getByRole("link", { name: /Prochain hébergement/ }).getByText("Cross Hotel Osaka").waitFor();
    await prep("Journées prévues").filter({ hasText: /1\s*\/22/ }).waitFor();
    await prep("Nuits réservées").filter({ hasText: /3\s*\/21/ }).waitFor();
    await prep("Trajets enregistrés").filter({ hasText: /1$/ }).waitFor();
    await prep("Incontournables à planifier").getByText("Okonomiyaki Mizuno").waitFor();
    await a.getByRole("link", { name: "Fushimi Inari" }).waitFor();
    await assertNoHorizontalScroll(a, "accueil");
    await a.screenshot({ path: `${SHOTS}/accueil-complet.png`, fullPage: true });
  });

  await step("« Afficher le billet » ouvre le code en plein écran", async () => {
    await a.getByRole("button", { name: "Afficher le billet" }).click();
    const full = a.getByRole("dialog", { name: "Billet plein écran : Carte d'embarquement" });
    await full.getByRole("img", { name: "Code de « Carte d'embarquement »" }).waitFor();
    await full.getByText("JAL JL46 · Paris → Osaka").waitFor();
    await full.getByRole("button", { name: "Fermer" }).click();
  });

  await step("les cartes mènent au trajet et à l'hôtel", async () => {
    await a.getByRole("link", { name: /Prochain trajet/ }).click();
    await a.waitForURL(/\/billets\?trajet=/);
    await a.getByRole("dialog").getByRole("heading", { name: "JAL JL46 · Paris → Osaka" }).waitFor();
    await a.goto(`${BASE}/accueil`);
    await a.getByRole("link", { name: /Prochain hébergement/ }).click();
    await a.waitForURL(/\/hebergements\?sejour=/);
    await a.getByRole("dialog").getByRole("heading", { name: "Cross Hotel Osaka" }).waitFor();
  });

  await step("vol de nuit et escales tirées des hébergements ; une escale ouvre le planning de ses jours", async () => {
    // Cas réel du groupe : départ le 9, arrivée le 10 ; la nuit du 9 se passe dans l'avion.
    await admin.from("transports").update({ arrival_date: "2027-03-10" }).eq("trip_id", trip.tripId).eq("reference", "JL46");
    await admin.from("accommodations").update({ check_in_date: "2027-03-10" }).eq("trip_id", trip.tripId).eq("name", "Cross Hotel Osaka");
    await ins("accommodations", { name: "Ryokan Kyoto", city: "Kyoto", check_in_date: "2027-03-12", check_out_date: "2027-03-15" });
    await ins("places", { name: "Kinkaku-ji", category: "monument", city: "Kyoto", lat: 35.0394, lng: 135.7292 });
    await a.goto(`${BASE}/accueil`);
    await prep("Nuits réservées").filter({ hasText: /5\s*\/20/ }).waitFor({ timeout: 30_000 });
    const stamps = a.getByRole("list", { name: "Escales du voyage" });
    await stamps.getByRole("link", { name: /^Osaka, du 10 mars au 12 mars \(2 nuits\)/ }).waitFor();
    await stamps.getByRole("link", { name: /^Kyoto, du 12 mars au 15 mars \(3 nuits\)/ }).click();
    await a.waitForURL(/\/planning\?escale=Kyoto&du=2027-03-12&au=2027-03-15/);
    const panel = a.getByRole("region", { name: "Escale à Kyoto" });
    await panel.getByText(/12 mars.*15 mars · 3 nuits/).waitFor();
    assert.equal(await a.locator("section[data-day]").count(), 4, "seulement les 4 jours de l'escale");
    await panel.getByLabel("Ajouter « Kinkaku-ji » au…").selectOption("2027-03-13");
    await a.locator("#jour-2027-03-13").getByText("Kinkaku-ji", { exact: true }).waitFor();
    await panel.getByText("Tous les lieux enregistrés à Kyoto sont déjà programmés.").waitFor();
    await assertNoHorizontalScroll(a, "planning d'une escale");
    await panel.getByRole("link", { name: "Tout le planning" }).click();
    await eventually(async () => assert.equal(await a.locator("section[data-day]").count(), 22));
    await a.goto(`${BASE}/hebergements`);
    await a.getByText(/5 nuits réservées sur 20 · nuit du mar\. 9 mars en transport/).waitFor();
  });

  await step("export JSON et CSV depuis les paramètres", async () => {
    await a.goto(`${BASE}/parametres`);
    const [json] = await Promise.all([a.waitForEvent("download"), a.getByRole("button", { name: "Tout (JSON)" }).click()]);
    assert.match(json.suggestedFilename(), /^japan-trip-\d{4}-\d{2}-\d{2}\.json$/);
    const data = JSON.parse(await (await import("node:fs/promises")).readFile(await json.path(), "utf8"));
    assert.equal(data.format, "japan-trip-export");
    assert.ok(data.activities.some((x) => x.title === "Dōtonbori"));
    const [csv] = await Promise.all([a.waitForEvent("download"), a.getByRole("button", { name: "Pot commun (CSV)" }).click()]);
    assert.match(csv.suggestedFilename(), /pot-commun.*\.csv$/);
  });

  await step("dupliquer le voyage : nouveau voyage affiché, planning décalé, sans billets", async () => {
    await a.getByRole("button", { name: "Dupliquer ce voyage" }).click();
    await a.getByLabel("Nom du nouveau voyage").fill("Japon 2028");
    await a.getByLabel("Date de début").fill("2028-04-01");
    await a.getByRole("button", { name: "Créer le voyage" }).click();
    await a.getByText("Voyage « Japon 2028 » créé et affiché.").waitFor();
    await a.goto(`${BASE}/planning`);
    await a.locator("#jour-2028-04-01").getByText("Dōtonbori").waitFor({ timeout: 20_000 });
    await a.goto(`${BASE}/billets`);
    await a.getByText("Aucun billet pour l'instant").waitFor();
    await a.goto(`${BASE}/parametres`);
    const opt = await a.getByLabel("Voyage affiché").locator("option", { hasText: "Japan Trip" }).getAttribute("value");
    await a.getByLabel("Voyage affiché").selectOption(opt);
    await a.goto(`${BASE}/billets`);
    await a.getByRole("button", { name: "Ouvrir le trajet « JAL JL46 · Paris → Osaka »" }).waitFor({ timeout: 20_000 });
  });

  console.log(`\nAccueil : ${done.length} étapes réussies.`);
} catch (e) {
  console.error("ÉCHEC", e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  // Le voyage dupliqué appartient au même groupe : supprimé avec lui.
  await cleanup(users, trip ? [trip.tripId] : []);
}
