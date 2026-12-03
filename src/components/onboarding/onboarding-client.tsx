"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { OBJECTIFS, OBJECTIF_LABELS, OBJECTIF_DESCRIPTIONS, TAILLE_FOYER_MIN, TAILLE_FOYER_MAX, type Objectif } from "@/lib/profil";
import { messageErreur } from "@/lib/erreur-api";

export default function OnboardingClient({
  householdSize: initialTaille,
  goal: initialGoal,
}: {
  householdSize: number;
  goal: Objectif;
}) {
  const router = useRouter();
  const [taille, setTaille] = useState(initialTaille);
  const [goal, setGoal] = useState<Objectif>(initialGoal);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function terminer() {
    setEnCours(true);
    setErreur(null);
    try {
      const res = await fetch("/api/profil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdSize: taille, goal, onboarded: true }),
      });
      if (res.ok) {
        router.push("/plan");
        router.refresh();
      } else {
        setErreur(await messageErreur(res, "Enregistrement impossible — réessaie."));
      }
    } catch {
      setErreur("Enregistrement impossible — réessaie.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="w-full max-w-md flex flex-col gap-6">
      <div className="text-center">
        <div className="text-5xl mb-2">🍙</div>
        <h1 className="text-2xl font-semibold text-miamz-vert">Bienvenue chez Miamz !</h1>
        <p className="text-sm text-texte-doux mt-1">
          Dis-nous en un peu plus sur toi pour personnaliser ton expérience.
        </p>
      </div>

      <div className="carte p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground mb-2">Taille du foyer</h2>
          <p className="text-xs text-texte-doux mb-3">
            Nombre de portions par défaut pour tes repas.
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setTaille((t) => Math.max(TAILLE_FOYER_MIN, t - 1))}
              disabled={taille <= TAILLE_FOYER_MIN || enCours}
              aria-label="Moins de personnes"
              className="bouton-secondaire h-11 w-11 px-0"
            >
              −
            </button>
            <span className="min-w-24 text-center text-lg font-semibold">
              {taille} {taille > 1 ? "personnes" : "personne"}
            </span>
            <button
              type="button"
              onClick={() => setTaille((t) => Math.min(TAILLE_FOYER_MAX, t + 1))}
              disabled={taille >= TAILLE_FOYER_MAX || enCours}
              aria-label="Plus de personnes"
              className="bouton-secondaire h-11 w-11 px-0"
            >
              +
            </button>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-foreground mb-2">Mon objectif</h2>
          <p className="text-xs text-texte-doux mb-3">
            Optionnel — Miamz adaptera ses suggestions.
          </p>
          <div className="grid gap-2">
            {OBJECTIFS.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setGoal(o)}
                aria-pressed={goal === o}
                disabled={enCours}
                className={`min-h-11 rounded-xl border p-3 text-left transition ${
                  goal === o
                    ? "border-[#4A6741] bg-[#A8E6CF]/25"
                    : "border-bordure bg-white hover:bg-[#A8E6CF]/10"
                }`}
              >
                <span className="block text-sm font-semibold text-foreground">{OBJECTIF_LABELS[o]}</span>
                <span className="mt-0.5 block text-xs text-texte-doux">{OBJECTIF_DESCRIPTIONS[o]}</span>
              </button>
            ))}
          </div>
        </div>

        {erreur && (
          <p role="status" aria-live="polite" className="text-sm text-danger">
            {erreur}
          </p>
        )}

        <button
          type="button"
          onClick={terminer}
          disabled={enCours}
          className="bouton min-h-11 w-full"
        >
          {enCours ? "Enregistrement…" : "C'est parti !"}
        </button>
      </div>
    </div>
  );
}