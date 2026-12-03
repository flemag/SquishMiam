# Création de recette assistée par IA — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dans `/recettes/nouvelle`, une idée écrite en quelques mots produit un brouillon complet prérempli (titre, portions, durée, tags, ingrédients, étapes).

**Architecture:** Logique pure testée (`creation-recette.ts`) → route `POST /api/recipes/assistant` (prompt profilé + parseur borné) → composant client `AssistantRecette` monté dans `formulaire-recette.tsx`, qui remplit le formulaire existant via un helper partagé avec l'import URL.

**Tech Stack:** Next.js 15 (App Router), OpenRouter (modèles gratuits), Vitest, Tailwind existant. Zéro nouvelle dépendance.

**Spec:** `docs/superpowers/specs/2026-11-24-creation-recette-ia-design.md`

## Global Constraints

- UI française, tutoiement, ton chaleureux.
- Mobile 360 px sans débordement ; cibles tactiles ≥ 44 px (`min-h-11`).
- Tout clic qui attend affiche un retour visuel (bouton désactivé + libellé d'attente).
- Aucune nouvelle dépendance npm ; pas de migration Prisma.
- Un seul appel IA par clic, `timeoutMs: 9000`, `maxTokens: 900`, aucun retry, aucun cache.
- L'IA ne modifie jamais la catégorie choisie par l'utilisateur et n'enregistre jamais la recette.
- `npm test` et `npm run build` verts avant chaque commit.
- Git hors PATH : `"C:\Program Files\Git\cmd\git.exe"`.

## Review Focus

- **IA indisponible / quota épuisé** : message doux + « Réessayer », jamais d'écran cassé ni de JSON brut.
- **Réponse IA malformée** (JSON cassé, ingrédients vides, titre vide) → repli propre, pas de brouillon partiel.
- **Idée vide ou > 300 caractères** : 400 API et message clair, aucun appel IA.
- **Foyer de 4 personnes** : le brouillon propose des portions cohérentes avec le profil.
- **Formulaire déjà rempli** : le brouillon remplace les champs préremplis mais ne touche pas à la catégorie.

---

### Task 1: Logique pure du brouillon

**Files:**
- Create: `src/lib/creation-recette.ts`
- Test: `tests/creation-recette.test.ts`

**Interfaces:**
- Consumes: `RecetteExtraite`, `parseServings` de `@/lib/import-recette`.
- Produces:
  - `MAX_IDEE: number` (= 300)
  - `ideeValide(idee: string): boolean`
  - `parserRecetteGeneree(contenu: string): RecetteExtraite | null`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { ideeValide, parserRecetteGeneree, MAX_IDEE } from "@/lib/creation-recette";

describe("ideeValide", () => {
  it("accepte une idée courte et refuse vide ou trop longue", () => {
    expect(ideeValide("gratin de courgettes")).toBe(true);
    expect(ideeValide("   ")).toBe(false);
    expect(ideeValide("x".repeat(MAX_IDEE + 1))).toBe(false);
  });
});

describe("parserRecetteGeneree", () => {
  it("lit un brouillon JSON valide", () => {
    const r = parserRecetteGeneree(
      JSON.stringify({
        title: "Gratin de courgettes",
        servings: 4,
        minutes: 35,
        tags: ["végé", "rapide"],
        ingredients: [{ nom: "courgettes", quantite: 3, unite: "pièce" }],
        steps: ["Préchauffer le four.", "Enfourner 30 min."],
      })
    );
    expect(r?.title).toBe("Gratin de courgettes");
    expect(r?.servings).toBe(4);
    expect(r?.minutes).toBe(35);
    expect(r?.ingredients).toHaveLength(1);
    expect(r?.steps).toHaveLength(2);
  });

  it("accepte un bloc ```json et nettoie les champs", () => {
    const r = parserRecetteGeneree(
      '```json\n{"title":"Tarte","servings":99,"tags":["  ","végé"],"ingredients":[{"nom":"pomme"}],"steps":["Mélanger."]}\n```'
    );
    expect(r?.servings).toBe(12);
    expect(r?.tags).toEqual(["végé"]);
    expect(r?.minutes).toBeUndefined();
  });

  it("renvoie null si la réponse est inexploitable", () => {
    expect(parserRecetteGeneree("pas du json")).toBeNull();
    expect(parserRecetteGeneree("null")).toBeNull();
    expect(parserRecetteGeneree('{"title":"","ingredients":[]}')).toBeNull();
    expect(parserRecetteGeneree('{"title":"Tarte"}')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/creation-recette.test.ts`
Expected: FAIL — module `@/lib/creation-recette` introuvable.

- [ ] **Step 3: Implement `src/lib/creation-recette.ts`**

`ideeValide` : trim non vide et longueur ≤ `MAX_IDEE` (300).

`parserRecetteGeneree` : retirer les fences ``` (début et fin), `JSON.parse` dans un try/catch, exiger un objet avec `title` non vide **et** `ingredients` tableau non vide ; `servings` via `parseServings` (borne 1–12) ; `minutes` seulement si entier > 0 ; `tags` = tableau de chaînes trimées non vides ; `ingredients` = objets `{ nom }` requis, `quantite` nombre > 0 sinon absent, `unite` chaîne non vide sinon absent ; `steps` = tableau de chaînes trimées non vides. Toute exception ou forme invalide → `null`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/creation-recette.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/creation-recette.ts tests/creation-recette.test.ts
git commit -m "feat: add pure recipe draft parser"
```

---

### Task 2: Route API d'assistance

**Files:**
- Create: `src/app/api/recipes/assistant/route.ts`

**Interfaces:**
- Consumes: `ideeValide`, `parserRecetteGeneree` de `@/lib/creation-recette` ; `demanderReponseIa` ; `phraseProfil` de `@/lib/profil`.
- Produces: `POST /api/recipes/assistant` → `{ recette: RecetteExtraite }`.

- [ ] **Step 1: Implement the route**

- 401 si non authentifié ; 400 si `ideeValide` est faux → message « Décris ton idée en quelques mots (300 caractères max). ».
- Charger `householdSize` et `goal` du user ; construire le prompt système : rôle de chef Miamz, format JSON strict `{ title, servings, minutes, tags, ingredients: [{ nom, quantite, unite }], steps }`, français, quantités réalistes, 1–12 portions, 3 à 8 ingrédients, 3 à 8 étapes, et `phraseProfil({ householdSize, goal })`.
- `demanderReponseIa([{ role: "system", ... }, { role: "user", content: idee }], { maxTokens: 900, temperature: 0.7, timeoutMs: 9000 })`.
- Contenu nul → 422 « Miamz n'a pas pu écrire cette recette — réessaie. » ; parseur nul → même 422 ; sinon `{ recette }`.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: compilation verte, route `ƒ /api/recipes/assistant` listée.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/recipes/assistant/route.ts
git commit -m "feat: add recipe assistant API"
```

---

### Task 3: Panneau assistant dans le formulaire

**Files:**
- Create: `src/components/recettes/assistant-recette.tsx`
- Modify: `src/components/recettes/formulaire-recette.tsx`

**Interfaces:**
- Consumes: `POST /api/recipes/assistant`, type `RecetteExtraite` de `@/lib/import-recette`.
- Produces: `export default function AssistantRecette({ onBrouillon }: { onBrouillon: (recette: RecetteExtraite) => void })`.

- [ ] **Step 1: Implement `AssistantRecette`**

- Carte crème/menthe avec titre « Une idée ? Miamz te prépare un brouillon ».
- Textarea `maxLength={300}`, `aria-label="Décris ton idée de recette"`, placeholder « Gratin de courgettes pour 2, rapide et végétarien ».
- 3 puces d'exemples cliquables qui remplissent le textarea : « Gratin rapide pour 2 », « Dîner végétarien de saison », « Plat familial pas cher ».
- 3 astuces statiques (décris le plat, le temps, le régime ; le foyer et l'objectif sont pris en compte).
- Bouton `bouton min-h-11 w-full` : « Proposer une recette » → pendant l'appel : `disabled`, libellé « Miamz rédige… ».
- Succès : ligne verte « Brouillon prêt — ajuste puis enregistre. » + appel de `onBrouillon(recette)`.
- Erreur : « Miamz n'a pas réussi à écrire cette recette — réessaie ou remplis à la main. » + bouton « Réessayer ».

- [ ] **Step 2: Wire into `formulaire-recette.tsx`**

- Extraire le remplissage de l'import URL dans une fonction locale `remplirDepuisRecette(r: RecetteExtraite)` (titre, portions, minutes, tags, ingrédients, étapes) réutilisée par `importerUrl` et par l'assistant.
- Insérer `<AssistantRecette onBrouillon={remplirDepuisRecette} />` **avant** la carte « Importer depuis le web ».
- Ne jamais toucher à `categorieId` dans `remplirDepuisRecette`.

- [ ] **Step 3: Verify build and tests**

Run: `npm test` puis `npm run build`
Expected: 180 tests verts (175 + 5), build vert.

- [ ] **Step 4: Commit**

```bash
git add src/components/recettes/assistant-recette.tsx src/components/recettes/formulaire-recette.tsx
git commit -m "feat: add AI recipe draft assistant"
```

---

### Task 4: Gate final et déploiement

- [ ] **Step 1: Full suite** — Run: `npm test` → tous les fichiers verts.
- [ ] **Step 2: Production build** — Run: `npm run build` → vert.
- [ ] **Step 3: Scope check** — Run: `git diff --stat 58e79aa..HEAD -- src tests package.json prisma/schema.prisma` → uniquement les fichiers des tâches 1 à 3 ; `package.json` et `prisma/schema.prisma` absents.
- [ ] **Step 4: Push** — Run: `git push origin main` → déploiement Vercel automatique.
- [ ] **Step 5: Ledger** — ajouter la section « Post-chantier » dans `.superpowers/sdd/2026-11-24-boutique-communautaire/progress.md` (commits du chantier).
