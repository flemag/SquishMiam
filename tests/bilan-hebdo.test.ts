import { describe, it, expect } from "vitest";
import { calculerBilanSemaine, genererMessageMiamz, objectifCalorique } from "@/lib/bilan-hebdo";

describe("calculerBilanSemaine", () => {
  it("gère une semaine vide", () => {
    const r = calculerBilanSemaine([], 2000);
    expect(r.nbRepas).toBe(0);
    expect(r.nbJoursVides).toBe(7);
    expect(r.nbCreneauxVides).toBe(21);
    expect(r.totalCalories).toBe(0);
    expect(r.pourcentageObjectif).toBe(0);
  });

  it("compte repas et jours remplis", () => {
    const entrees = [
      { date: "2026-11-23", slot: "DINER", servings: 1, nutrition: { calories: 600, proteines: 30, glucides: 60, lipides: 20 } },
      { date: "2026-11-24", slot: "DEJEUNER", servings: 1, nutrition: { calories: 500, proteines: 25, glucides: 50, lipides: 15 } },
      { date: "2026-11-24", slot: "DINER", servings: 1, nutrition: null },
    ];
    const r = calculerBilanSemaine(entrees, 2000);
    expect(r.nbRepas).toBe(3);
    expect(r.nbJoursRemplis).toBe(2);
    expect(r.nbJoursVides).toBe(5);
    expect(r.totalCalories).toBe(1100);
    expect(r.moyCalories).toBe(1100 / 2);
  });

  it("ignore les entrées sans nutrition dans les totaux", () => {
    const entrees = [
      { date: "2026-11-23", slot: "DINER", servings: 1, nutrition: null },
    ];
    const r = calculerBilanSemaine(entrees, 2000);
    expect(r.totalCalories).toBe(0);
    expect(r.moyCalories).toBe(0);
  });

  it("calcule le pourcentage d'objectif", () => {
    const entrees = [
      { date: "2026-11-23", slot: "DINER", servings: 1, nutrition: { calories: 2000, proteines: 0, glucides: 0, lipides: 0 } },
    ];
    const r = calculerBilanSemaine(entrees, 2000);
    expect(r.pourcentageObjectif).toBe(100);
  });
});

describe("objectifCalorique", () => {
  it("retourne les bonnes valeurs", () => {
    expect(objectifCalorique("equilibre")).toBe(2000);
    expect(objectifCalorique("perte_poids")).toBe(1600);
    expect(objectifCalorique("prise_masse")).toBe(2500);
    expect(objectifCalorique("sante")).toBe(1800);
    expect(objectifCalorique("famille")).toBe(2000);
    expect(objectifCalorique("inconnu")).toBe(2000);
  });
});

describe("genererMessageMiamz", () => {
  it("félicite quand tout est rempli", () => {
    const r = { nbRepas: 21, nbJoursRemplis: 7, nbJoursVides: 0, joursVides: [], nbCreneauxVides: 0, totalCalories: 14000, moyCalories: 2000, objectifCalorique: 2000, pourcentageObjectif: 100, totalProteines: 0, totalGlucides: 0, totalLipides: 0, joursComplets: 7, joursIncomplets: 0 };
    const m = genererMessageMiamz(r);
    expect(m.length).toBeGreaterThan(0);
  });

  it("conseille quand des jours sont vides", () => {
    const r = { nbRepas: 5, nbJoursRemplis: 3, nbJoursVides: 4, joursVides: ["2026-11-25"], nbCreneauxVides: 16, totalCalories: 3000, moyCalories: 1000, objectifCalorique: 2000, pourcentageObjectif: 50, totalProteines: 0, totalGlucides: 0, totalLipides: 0, joursComplets: 1, joursIncomplets: 2 };
    const m = genererMessageMiamz(r);
    expect(m.toLowerCase()).toContain("vide");
  });
});
