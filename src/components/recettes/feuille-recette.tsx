"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FeuilleModale from "@/components/ui/feuille-modale";
import FormulaireAjoutPlanning from "@/components/plan/ajout-planning";

export type RecetteFiche = {
  id: string;
  title: string;
  servings: number;
  minutes: number | null;
  tags: string[];
  ingredients: unknown;
  steps: unknown;
  categorieId: string | null;
  categorieNom: string | null;
  isPublic: boolean;
  validatedAt: Date | string | null;
  validationCount: number;
  isSharedCopy: boolean;
  createdById: string;
  validators: string[];
  calories?: number | null;
  proteines?: number | null;
  glucides?: number | null;
  lipides?: number | null;
};

/** Nom + « — quantite unite » si présents ; tolérant (Json Prisma). */
function formaterIngredient(i: unknown): string {
  if (typeof i === "string") return i;
  if (typeof i === "object" && i !== null && "nom" in i) {
    const { nom, quantite, unite } = i as { nom: unknown; quantite?: unknown; unite?: unknown };
    if (typeof nom !== "string") return "";
    const suite =
      (typeof quantite === "number" && quantite > 0) || typeof quantite === "string"
        ? ` — ${quantite}${typeof unite === "string" && unite ? ` ${unite}` : ""}`
        : "";
    return `${nom}${suite}`;
  }
  return "";
}

/**
 * Fiche recette en bottom sheet : méta, tags, ingrédients formatés, étapes,
 * ajout rapide au planning et suppression dans le footer. Ne emit aucun
 * événement Miamz à la suppression (règle du ledger 2a) ; l'ajout au planning
 * émet « repas-planifie » comme la grille.
 */
export default function FeuilleRecette({
  recette,
  onFermer,
}: {
  recette: RecetteFiche | null;
  onFermer: () => void;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [boostEnCours, setBoostEnCours] = useState(false);
  const [boostMessage, setBoostMessage] = useState<string | null>(null);
  const [boostErreur, setBoostErreur] = useState(false);

  async function supprimer() {
    if (!recette) return;
    setEnCours(true);
    setErreur(false);
    try {
      const res = await fetch(`/api/recipes/${recette.id}`, { method: "DELETE" });
      if (res.ok) {
        onFermer();
        router.refresh();
      } else {
        setErreur(true);
      }
    } finally {
      setEnCours(false);
    }
  }

  async function booster() {
    if (!recette) return;
    setBoostEnCours(true);
    setBoostMessage(null);
    setBoostErreur(false);
    try {
      const res = await fetch(`/api/recipes/${recette.id}/boost`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBoostMessage("✨ Recette mise en avant pour 7 jours !");
        router.refresh();
      } else {
        setBoostErreur(true);
        setBoostMessage(data.error ?? "Boost impossible — réessaie.");
      }
    } catch {
      setBoostErreur(true);
      setBoostMessage("Boost impossible — réessaie.");
    } finally {
      setBoostEnCours(false);
    }
  }

  if (!recette) return null;

  const ingredients = (Array.isArray(recette.ingredients) ? recette.ingredients : [])
    .map(formaterIngredient)
    .filter(Boolean);
  const etapes = (Array.isArray(recette.steps) ? recette.steps : []).filter(
    (e): e is string => typeof e === "string" && e.length > 0
  );

  return (
    <FeuilleModale
      ouvert
      onFermer={onFermer}
      titre={recette.title}
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setAjoutOuvert((v) => !v)}
            aria-expanded={ajoutOuvert}
            className="bouton min-h-11 w-full"
          >
            Ajouter au planning
          </button>
          <button type="button" onClick={supprimer} disabled={enCours} className="bouton-danger min-h-11 w-full">
            {enCours ? "Suppression…" : "Supprimer la recette"}
          </button>
        </div>
      }
    >
      <p className="text-sm text-texte-doux">
        {recette.servings} portion{recette.servings > 1 ? "s" : ""}
        {recette.minutes ? ` · ${recette.minutes} min` : ""}
      </p>
      {erreur && <p className="mt-2 text-sm text-danger">Suppression impossible — réessaie.</p>}

      {ajoutOuvert && (
        <div className="mt-3 rounded-2xl border border-[#A8E6CF] bg-[#A8E6CF]/10 p-3">
          <h3 className="mb-2 text-sm font-semibold text-foreground">Ajouter au planning</h3>
          <FormulaireAjoutPlanning recette={{ id: recette.id, title: recette.title }} />
        </div>
      )}

      {recette.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {recette.tags.map((t) => (
            <span key={t} className="puce">
              {t}
            </span>
          ))}
        </div>
      )}

      {(recette.calories || recette.proteines || recette.glucides || recette.lipides) && (
        <div className="mt-3 rounded-xl border border-[#A8E6CF]/40 bg-[#A8E6CF]/10 p-3">
          <h3 className="text-xs font-semibold text-[#2e5340]">Nutrition (par portion)</h3>
          <div className="mt-1 flex flex-wrap gap-3 text-sm text-foreground">
            {recette.calories != null && <span className="font-medium">{recette.calories} kcal</span>}
            {recette.proteines != null && <span>P {recette.proteines}g</span>}
            {recette.glucides != null && <span>G {recette.glucides}g</span>}
            {recette.lipides != null && <span>L {recette.lipides}g</span>}
          </div>
        </div>
      )}

      {/* Boost boutique */}
      {recette.isPublic && (
        <div className="mt-4 rounded-2xl border border-[#E07A5F]/30 bg-[#E07A5F]/5 p-3">
          <h3 className="text-sm font-semibold text-foreground">Mettre en avant</h3>
          <p className="mt-1 text-xs text-texte-doux">
            3 jetons → 7 jours en tête de la boutique.
          </p>
          {boostMessage && (
            <p className={`mt-2 text-sm font-medium ${boostErreur ? "text-danger" : "text-[#4A6741]"}`}>
              {boostMessage}
            </p>
          )}
          <button
            type="button"
            onClick={booster}
            disabled={boostEnCours}
            className="bouton mt-2 min-h-11 w-full"
          >
            {boostEnCours ? "Boost…" : "Mettre en avant (3 jetons)"}
          </button>
        </div>
      )}

      {ingredients.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-foreground">Ingrédients</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-foreground">
            {ingredients.map((ing, i) => (
              <li key={i}>{ing}</li>
            ))}
          </ul>
        </>
      )}

      {etapes.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-foreground">Étapes</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-foreground">
            {etapes.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ol>
        </>
      )}
    </FeuilleModale>
  );
}
