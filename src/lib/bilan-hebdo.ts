export type NutritionPar100g = {
  calories: number;
  proteines: number;
  glucides: number;
  lipides: number;
};

export type NutritionRecette = {
  calories: number;
  proteines: number;
  glucides: number;
  lipides: number;
};

export type BilanJour = {
  date: string;
  repas: number;
  calories: number;
  proteines: number;
  glucides: number;
  lipides: number;
  complet: boolean;
};

export type BilanSemaine = {
  nbRepas: number;
  nbJoursRemplis: number;
  nbJoursVides: number;
  joursVides: string[];
  nbCreneauxVides: number;
  totalCalories: number;
  moyCalories: number;
  objectifCalorique: number;
  pourcentageObjectif: number;
  totalProteines: number;
  totalGlucides: number;
  totalLipides: number;
  joursComplets: number;
  joursIncomplets: number;
};

const JOURS_SEMAINE = 7;
const CRENEAUX_PAR_JOUR = 3;

/** Calcule l'objectif calorique journalier selon l'objectif nutritionnel. */
export function objectifCalorique(goal: string): number {
  switch (goal) {
    case "perte_poids": return 1600;
    case "prise_masse": return 2500;
    case "sante": return 1800;
    case "famille": return 2000;
    case "equilibre":
    default: return 2000;
  }
}

/** Calcule le bilan de la semaine à partir des entrées du plan. */
export function calculerBilanSemaine(
  entrees: { date: string; slot: string; servings: number; nutrition: NutritionRecette | null }[],
  objectifCaloriqueVal: number,
): BilanSemaine {
  const joursMap = new Map<string, {
    nbRepas: number;
    calories: number;
    proteines: number;
    glucides: number;
    lipides: number;
  }>();

  for (const e of entrees) {
    const existing = joursMap.get(e.date) ?? {
      nbRepas: 0,
      calories: 0,
      proteines: 0,
      glucides: 0,
      lipides: 0,
    };
    existing.nbRepas += 1;
    if (e.nutrition) {
      const s = e.servings > 0 ? e.servings : 1;
      existing.calories += e.nutrition.calories * s;
      existing.proteines += e.nutrition.proteines * s;
      existing.glucides += e.nutrition.glucides * s;
      existing.lipides += e.nutrition.lipides * s;
    }
    joursMap.set(e.date, existing);
  }

  const joursRemplis = joursMap.size;
  const nbJoursVides = JOURS_SEMAINE - joursRemplis;
  const nbRepas = entrees.length;

  let totalCalories = 0;
  let totalProteines = 0;
  let totalGlucides = 0;
  let totalLipides = 0;
  let joursComplets = 0;
  let joursIncomplets = 0;

  for (const [, data] of joursMap) {
    totalCalories += data.calories;
    totalProteines += data.proteines;
    totalGlucides += data.glucides;
    totalLipides += data.lipides;

    // Un jour est "complet" s'il a au moins 3 repas (un par créneau)
    if (data.nbRepas >= CRENEAUX_PAR_JOUR) {
      joursComplets += 1;
    } else {
      joursIncomplets += 1;
    }
  }

  const moyCalories = joursRemplis > 0 ? Math.round(totalCalories / joursRemplis) : 0;
  const pourcentageObjectif = objectifCaloriqueVal > 0
    ? Math.round((moyCalories / objectifCaloriqueVal) * 100)
    : 0;

  const joursVides = Array.from({ length: JOURS_SEMAINE }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - d.getUTCDay() + i);
    return d.toISOString().slice(0, 10);
  }).filter((d) => !joursMap.has(d));

  return {
    nbRepas,
    nbJoursRemplis: joursRemplis,
    nbJoursVides,
    joursVides,
    nbCreneauxVides: nbJoursVides * CRENEAUX_PAR_JOUR,
    totalCalories,
    moyCalories,
    objectifCalorique: objectifCaloriqueVal,
    pourcentageObjectif,
    totalProteines: Math.round(totalProteines),
    totalGlucides: Math.round(totalGlucides),
    totalLipides: Math.round(totalLipides),
    joursComplets,
    joursIncomplets,
  };
}

/** Génère un message Miamz personnalisé basé sur le bilan. */
export function genererMessageMiamz(bilan: BilanSemaine): string {
  const { nbRepas, nbJoursVides, pourcentageObjectif, moyCalories, objectifCalorique: objectif } = bilan;

  if (nbRepas === 0) {
    return "Ta semaine est encore vide ! Ajoute quelques repas pour commencer et je pourrai t'aider à mieux manger. 🍙";
  }

  if (nbJoursVides === 0 && nbRepas >= 21) {
    return "Semaine complète ! Bravo, tu as planifié tous tes repas. C'est top pour rester organisé. ✨";
  }

  if (pourcentageObjectif >= 90) {
    return "Super semaine ! Tu tiens bien ton objectif calorique. Continues comme ça ! 💪";
  }

  if (pourcentageObjectif >= 70) {
    return `Tu es à ${pourcentageObjectif}% de ton objectif calorique (${objectif} kcal/jour). C'est presque là, un petit effort et tu y es !`;
  }

  if (nbJoursVides > 0) {
    return `Il reste ${nbJoursVides} jour(s) vide(s). Ajoute quelques dîners pour compléter ta semaine et atteindre ton objectif.`;
  }

  return "Ta semaine avance bien. Ajoute encore quelques repas pour compléter ton planning et atteindre tes objectifs. 🍙";
}
