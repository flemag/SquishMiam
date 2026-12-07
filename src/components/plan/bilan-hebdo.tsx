"use client";

import { calculerBilanSemaine, genererMessageMiamz } from "@/lib/bilan-hebdo";

export type EntreeSemaine = {
  date: string;
  slot: string;
  servings: number;
  nutrition: {
    calories: number;
    proteines: number;
    glucides: number;
    lipides: number;
  } | null;
};

export default function BilanHebdo({
  entrees,
  objectifCalorique = 2000,
}: {
  entrees: EntreeSemaine[];
  objectifCalorique?: number;
}) {
  const bilan = calculerBilanSemaine(entrees, objectifCalorique);

  return (
    <div className="carte p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Bilan de la semaine</h3>
        <span className="text-xs font-semibold text-[#4A6741]">
          {bilan.pourcentageObjectif}% de l'objectif
        </span>
      </div>

      <div className="flex items-center justify-between text-xs text-texte-doux mb-3">
        <span>{bilan.moyCalories} kcal / jour</span>
        <span>{bilan.objectifCalorique} kcal / jour (objectif)</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#A8E6CF]/30">
        <div
          className="h-full rounded-full bg-[#4A6741] transition-all"
          style={{ width: `${Math.min(100, bilan.pourcentageObjectif)}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label="Repas" value={bilan.nbRepas} suffix="/21" />
        <StatCard label="Jours remplis" value={bilan.nbJoursRemplis} suffix="/7" />
        <StatCard label="Protéines" value={Math.round(bilan.totalProteines / Math.max(1, bilan.nbJoursRemplis))} suffix="g/jour" />
        <StatCard label="Glucides" value={Math.round(bilan.totalGlucides / Math.max(1, bilan.nbJoursRemplis))} suffix="g/jour" />
      </div>

      {bilan.nbJoursVides > 0 && (
        <div className="flex items-center justify-between text-sm text-texte-doux">
          <span>Jours sans repas :</span>
          <span className="font-medium text-[#B0413E]">{bilan.nbJoursVides}</span>
        </div>
      )}

      <div className="rounded-xl border border-[#A8E6CF]/50 bg-[#A8E6CF]/10 p-3 text-sm text-texte-doux">
        {genererMessageMiamz(bilan)}
      </div>
    </div>
  );
}

function StatCard({ label, value, suffix }: { label: string; value: number; suffix: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-texte-doux">{label}</span>
      <div className="flex items-baseline gap-1">
        <span className="text-lg font-semibold text-[#4A6741]">{value}</span>
        <span className="text-xs text-texte-doux">{suffix}</span>
      </div>
    </div>
  );
}
