import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { formatDateIso, formatJourFr, getWeekDates, SLOTS, SLOT_LABELS, weekStart } from "@/lib/plan";
import { objectifCalorique } from "@/lib/bilan-hebdo";
import GrillePlan from "@/components/plan/grille";
import AnalyseMiamz from "@/components/miamz/analyse";
import BilanHebdo from "@/components/plan/bilan-hebdo";

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<{ semaine?: string }>;
}) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) redirect("/connexion");

  const { semaine } = await searchParams;
  const paramsValides =
    semaine && /^\d{4}-\d{2}-\d{2}$/.test(semaine) && !isNaN(new Date(semaine).getTime());
  const ref = paramsValides ? new Date(semaine) : new Date();
  const dates = getWeekDates(ref);
  const debut = weekStart(ref);
  const fin = new Date(debut);
  fin.setUTCDate(fin.getUTCDate() + 7);

  const [entries, recipes, categoriesTriees, profil] = await Promise.all([
    db.mealPlanEntry.findMany({
      where: { ownerId: userId, date: { gte: debut, lt: fin } },
      select: {
        id: true,
        date: true,
        slot: true,
        servings: true,
        recipeId: true,
        order: true,
        recipe: { select: { id: true, title: true, calories: true, proteines: true, glucides: true, lipides: true } },
      },
      orderBy: [{ date: "asc" }, { slot: "asc" }, { order: "asc" }],
    }),
    db.recipe.findMany({
      where: { createdById: userId },
      select: { id: true, title: true, minutes: true, ingredients: true, categorieId: true },
      orderBy: { title: "asc" },
    }),
    db.categorie.findMany({
      where: { masquee: false },
      select: { id: true, nom: true },
    }).then((cats) => cats.sort((a, b) => a.nom.localeCompare(b.nom, "fr"))),
    db.user.findUnique({ where: { id: userId }, select: { householdSize: true, goal: true } }),
  ]);

  const prev = new Date(debut);
  prev.setUTCDate(prev.getUTCDate() - 7);
  const next = new Date(debut);
  next.setUTCDate(next.getUTCDate() + 7);

  const nutritionEntries = entries.map((e) => {
    const nut = e.recipe.calories != null
      ? { calories: e.recipe.calories, proteines: e.recipe.proteines ?? 0, glucides: e.recipe.glucides ?? 0, lipides: e.recipe.lipides ?? 0 }
      : null;
    return { date: e.date.toISOString().slice(0, 10), slot: String(e.slot), servings: e.servings, nutrition: nut };
  });

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-miamz-vert">La semaine des repas</h1>
          <p className="text-sm text-texte-doux">
            {formatJourFr(dates[0])} → {formatJourFr(dates[6])}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AnalyseMiamz portee="semaine" semaine={formatDateIso(debut)} label="Analyser ma semaine" />
          <a href={`/plan?semaine=${formatDateIso(prev)}`} className="bouton-secondaire px-4">
            ← Semaine
          </a>
          <a href={`/plan?semaine=${formatDateIso(next)}`} className="bouton-secondaire px-4">
            Semaine →
          </a>
        </div>
      </div>

      {recipes.length === 0 ? (
        <div className="carte p-10 text-center">
          <div className="text-4xl">📖</div>
          <p className="mt-3 font-medium text-texte-doux">Il te faut des recettes pour commencer.</p>
          <a href="/recettes/nouvelle" className="bouton mt-3">Créer une recette</a>
        </div>
      ) : (
        <>
          <GrillePlan
            dates={dates.map((d) => d.toISOString())}
            slots={[...SLOTS]}
            slotLabels={SLOT_LABELS}
            entries={entries.map((e) => ({
              id: e.id,
              date: e.date.toISOString(),
              slot: e.slot,
              servings: e.servings,
              recipeId: e.recipeId,
              title: e.recipe.title,
              order: e.order,
            }))}
            recipes={recipes}
            categories={categoriesTriees}
            portionsDefaut={profil?.householdSize ?? 1}
          />
          <BilanHebdo entrees={nutritionEntries} objectifCalorique={objectifCalorique(profil?.goal ?? "equilibre")} />
        </>
      )}
    </main>
  );
}
