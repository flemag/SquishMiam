# Admin — publication libre et gestion des jetons — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** L'admin publie ses recettes sans attendre 3 validations, modère la boutique depuis un onglet dédié, et dispose d'un onglet « Jetons » complet (soldes, crédit/débit motivé, historique).

**Architecture:** Logique pure testée (`admin-boutique.ts`, `jetons-admin.ts`) → routes admin (`/api/admin/recipes`, `/api/admin/tokens`) + ajustement de `/api/recipes/[id]/publish` → deux pages admin (`/admin/boutique`, `/admin/jetons`) et leurs clients, plus deux onglets de navigation.

**Tech Stack:** Next.js 15 (App Router), Prisma, Vitest, Tailwind existant. Zéro nouvelle dépendance, aucune migration Prisma.

**Spec:** `docs/superpowers/specs/2026-11-24-admin-publication-jetons-design.md`

## Global Constraints

- UI française, tutoiement ; ton admin factuel et bref.
- Mobile 360 px sans débordement ; cibles tactiles ≥ 44 px (`min-h-11`).
- Tout clic qui attend affiche un retour visuel (bouton désactivé + libellé d'attente).
- Aucune nouvelle dépendance npm ; aucune migration Prisma (schéma existant suffisant).
- Toute route `/api/admin/*` vérifie explicitement le rôle `ADMIN` (403 sinon), comme `/api/admin/keys`.
- Un débit ne peut jamais rendre un solde négatif (409 « Solde insuffisant »).
- Montants entiers, `|montant| ≤ 1000`, motifs limités à `bonus`, `correction`, `geste`.
- `npm test` et `npm run build` verts avant chaque commit.
- Git hors PATH : `"C:\Program Files\Git\cmd\git.exe"`.

## Review Focus

- **Solde de 0 et débit demandé** : refusé (409), le solde reste à 0.
- **Montant décimal, nul, négatif hors limite** : 400, aucune écriture en base.
- **Motif inconnu** : 400, aucune transaction fantôme.
- **Recette publiée par l'admin puis retirée** : compteurs (`validationCount`, `validators`, `sharedWith`) remis à zéro, statut redevenu « privée ».
- **Utilisateur non admin** : 403 sur toutes les routes `/api/admin/*`, et la publication d'une recette d'un tiers reste refusée.

---

### Task 1: Logique pure admin

**Files:**
- Create: `src/lib/admin-boutique.ts`
- Create: `src/lib/jetons-admin.ts`
- Test: `tests/admin-boutique.test.ts`
- Test: `tests/jetons-admin.test.ts`

**Interfaces:**
- Produces:
  - `type StatutBoutique = "privee" | "en_attente" | "publiee"`
  - `statutBoutique({ isPublic, validatedAt }: { isPublic: boolean; validatedAt: Date | null }): StatutBoutique`
  - `champsModeration(publie: boolean, now: Date): Record<string, unknown>`
  - `MOTIFS_JETONS: readonly ["bonus", "correction", "geste"]`
  - `type MotifJeton = (typeof MOTIFS_JETONS)[number]`
  - `LIBELLES_MOTIF: Record<string, string>` (`bonus` → « Bonus », `correction` → « Correction », `geste` → « Geste de l'admin », `validation` → « Validation », `achat` → « Achat »)
  - `validerMouvement({ amount, reason, solde }: { amount: unknown; reason: unknown; solde: number }): { ok: true; amount: number; reason: MotifJeton } | { ok: false; raison: string }`
  - `libelleMotif(reason: string): string`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/admin-boutique.test.ts
import { describe, it, expect } from "vitest";
import { statutBoutique, champsModeration } from "@/lib/admin-boutique";

describe("statutBoutique", () => {
  it("distingue privée, en attente et publiée", () => {
    expect(statutBoutique({ isPublic: false, validatedAt: null })).toBe("privee");
    expect(statutBoutique({ isPublic: true, validatedAt: null })).toBe("en_attente");
    expect(statutBoutique({ isPublic: true, validatedAt: new Date() })).toBe("publiee");
  });
});

describe("champsModeration", () => {
  it("publie d'office en horodatant", () => {
    const now = new Date("2026-11-24T10:00:00Z");
    expect(champsModeration(true, now)).toEqual({
      isPublic: true,
      publishedAt: now,
      validatedAt: now,
    });
  });

  it("retire proprement et remet les compteurs à zéro", () => {
    expect(champsModeration(false, new Date())).toEqual({
      isPublic: false,
      publishedAt: null,
      validatedAt: null,
      validationCount: 0,
      validators: [],
      sharedWith: [],
    });
  });
});
```

```ts
// tests/jetons-admin.test.ts
import { describe, it, expect } from "vitest";
import { validerMouvement, libelleMotif, MOTIFS_JETONS } from "@/lib/jetons-admin";

describe("validerMouvement", () => {
  it("accepte un crédit et un débit valides", () => {
    expect(validerMouvement({ amount: 5, reason: "bonus", solde: 0 })).toEqual({
      ok: true,
      amount: 5,
      reason: "bonus",
    });
    expect(validerMouvement({ amount: -2, reason: "correction", solde: 4 })).toEqual({
      ok: true,
      amount: -2,
      reason: "correction",
    });
  });

  it("refuse un montant nul, décimal ou hors limite", () => {
    expect(validerMouvement({ amount: 0, reason: "bonus", solde: 0 }).ok).toBe(false);
    expect(validerMouvement({ amount: 1.5, reason: "bonus", solde: 0 }).ok).toBe(false);
    expect(validerMouvement({ amount: 1001, reason: "bonus", solde: 0 }).ok).toBe(false);
  });
});
```

(Remplace la ligne `validerMovement ?? true` par les assertions réelles : `expect(validerMouvement({ amount: 1.5, reason: "bonus", solde: 0 }).ok).toBe(false);` et `expect(validerMouvement({ amount: 1001, reason: "bonus", solde: 0 }).ok).toBe(false);`.)

```ts
  it("refuse un motif inconnu", () => {
    expect(validerMouvement({ amount: 3, reason: "pirate", solde: 0 }).ok).toBe(false);
  });

  it("refuse un débit supérieur au solde", () => {
    const r = validerMouvement({ amount: -5, reason: "geste", solde: 2 });
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.raison).toContain("Solde insuffisant");
  });

  it("expose les motifs et leurs libellés", () => {
    expect(MOTIFS_JETONS).toContain("bonus");
    expect(libelleMotif("validation")).toBe("Validation");
    expect(libelleMotif("mystere")).toBe("mystere");
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/admin-boutique.test.ts tests/jetons-admin.test.ts`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implement `src/lib/admin-boutique.ts` et `src/lib/jetons-admin.ts`**

`statutBoutique` : `!isPublic` → `"privee"` ; `isPublic && !validatedAt` → `"en_attente"` ; sinon `"publiee"`.

`champsModeration(publie, now)` : retourne exactement les objets attendus par les tests.

`validerMouvement` : `amount` doit être un entier non nul avec `|amount| ≤ 1000` sinon `{ ok: false, raison: "Montant invalide (1 à 1000)." }` ; `reason` doit appartenir à `MOTIFS_JETONS` sinon `{ ok: false, raison: "Motif inconnu." }` ; si `amount < 0 && solde + amount < 0` → `{ ok: false, raison: "Solde insuffisant." }` ; sinon `{ ok: true, amount, reason }`.

`libelleMotif(reason)` : `LIBELLES_MOTIF[reason] ?? reason`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/admin-boutique.test.ts tests/jetons-admin.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-boutique.ts src/lib/jetons-admin.ts tests/admin-boutique.test.ts tests/jetons-admin.test.ts
git commit -m "feat: add admin boutique and token pure logic"
```

---

### Task 2: Publication admin et API de modération

**Files:**
- Modify: `src/app/api/recipes/[id]/publish/route.ts`
- Create: `src/app/api/admin/recipes/route.ts`
- Create: `src/app/api/admin/recipes/[id]/route.ts`

**Interfaces:**
- Consumes: `statutBoutique`, `champsModeration` de `@/lib/admin-boutique`.
- Produces:
  - `GET /api/admin/recipes?recherche=` → `{ recettes: { id, titre, auteur, statut, validations, isPublic, publishedAt, validatedAt, createdAt }[] }`
  - `PATCH /api/admin/recipes/[id]` `{ publie: boolean }` → `{ ok: true, statut: StatutBoutique }`

- [ ] **Step 1: Admin bypass in the publish route**

Dans `src/app/api/recipes/[id]/publish/route.ts` : charger le rôle du session user ; dans la branche `publish`, inclure `validatedAt: now` **uniquement** si le rôle est `ADMIN`. La branche retrait reste inchangée (elle nettoie déjà `validatedAt`).

- [ ] **Step 2: Create `GET /api/admin/recipes`**

Authentifié + `role === "ADMIN"` sinon 403. Recherche `recherche` sur le titre ou le nom de l'auteur (`contains`, `mode: "insensitive"`), 100 max, tri `createdAt desc`. `statut` calculé avec `statutBoutique`. Ne jamais renvoyer d'`ingredients`/`steps` (poids inutile).

- [ ] **Step 3: Create `PATCH /api/admin/recipes/[id]`**

Authentifié + ADMIN sinon 403 ; corps `{ publie: boolean }` sinon 400 ; 404 si recette inconnue ; `db.recipe.update({ data: champsModeration(publie, new Date()) })` ; réponse `{ ok: true, statut }`.

- [ ] **Step 4: Verify the build**

Run: `npm run build` → vert, routes `/api/admin/recipes` listées.

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/recipes/[id]/publish/route.ts" src/app/api/admin/recipes
git commit -m "feat: allow admin publishing and boutique moderation"
```

---

### Task 3: Onglet admin Boutique

**Files:**
- Create: `src/app/admin/boutique/page.tsx`
- Create: `src/components/admin/boutique-admin.tsx`
- Modify: `src/components/admin/onglets-admin.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/recipes`, `PATCH /api/admin/recipes/[id]`, `StatutBoutique`.
- Produces: page `/admin/boutique` + onglet « Boutique » dans la nav admin.

- [ ] **Step 1: Implement `BoutiqueAdmin`**

- Props : `{ recettes: RecetteAdminVue[] }` avec `{ id, titre, auteur, statut, validations, isPublic, publishedAt }`.
- Recherche client (titre ou auteur) ; champ `champ` + `min-h-11`.
- Badge de statut : « Publiee » (menthe), « En attente » (lilas), « Privée » (gris).
- Boutons : « Publier d'office » (visible si statut ≠ publiée) et « Retirer » (visible si statut ≠ privée) ; le retrait demande une confirmation inline (bouton « Confirmer ? ») avant le PATCH.
- Pendant l'appel : bouton désactivé + « Publication… » / « Retrait… » ; après : `router.refresh()` et message de confirmation.
- Cartes empilées en mobile (pas de table).

- [ ] **Step 2: Implement the page**

`src/app/admin/boutique/page.tsx` : `await exigerAdmin()` puis charger les recettes côté serveur (même `where` que l'API, `take: 100`) et rendre `<BoutiqueAdmin recettes={...} />` avec le titre « Boutique » et une phrase d'explication (« L'admin publie sans attendre les 3 validations. »).

- [ ] **Step 3: Add the nav tab**

Dans `onglets-admin.tsx`, ajouter `{ href: "/admin/boutique", label: "Boutique" }` dans `ONGLETS`.

- [ ] **Step 4: Verify build and tests** — `npm test` puis `npm run build` → verts.

- [ ] **Step 5: Commit**

```bash
git add src/app/admin/boutique src/components/admin/boutique-admin.tsx src/components/admin/onglets-admin.tsx
git commit -m "feat: add admin boutique moderation tab"
```

---

### Task 4: API jetons

**Files:**
- Create: `src/app/api/admin/tokens/route.ts`

**Interfaces:**
- Consumes: `validerMouvement`, `MOTIFS_JETONS`, `LIBELLES_MOTIF` de `@/lib/jetons-admin`.
- Produces:
  - `GET /api/admin/tokens?recherche=` → `{ utilisateurs: { id, nom, email, role, tokens }[], transactions: { id, userId, nom, email, amount, reason, libelle, recette, createdAt }[] }`
  - `POST /api/admin/tokens` `{ userId, amount, reason }` → `{ ok: true, tokens, amount, reason }`

- [ ] **Step 1: Implement GET**

Authentifié + ADMIN sinon 403. Utilisateurs : `take: 100`, recherche nom/email, tri `tokens desc`. Transactions : `take: 100`, `orderBy: { createdAt: "desc" }`, `include: { user: { select: { name, email } }, recipe: { select: { title } } }`, `libelle` via `libelleMotif`.

- [ ] **Step 2: Implement POST**

Authentifié + ADMIN sinon 403 ; corps `{ userId, amount, reason }` ; user introuvable → 404 ; `validerMouvement({ amount, reason, solde: user.tokens })` → si `!ok`, 400 avec `raison` ; `db.$transaction` : `user.update({ data: { tokens: { increment: amount } } })` + `tokenTransaction.create({ data: { userId, amount, reason } })` ; réponse `{ ok: true, tokens: user.tokens + amount, amount, reason }`.

- [ ] **Step 3: Verify the build** — `npm run build` → vert, route `/api/admin/tokens` listée.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/admin/tokens/route.ts
git commit -m "feat: add admin token management API"
```

---

### Task 5: Onglet admin Jetons

**Files:**
- Create: `src/app/admin/jetons/page.tsx`
- Create: `src/components/admin/jetons-client.tsx`
- Modify: `src/components/admin/onglets-admin.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/tokens`, `POST /api/admin/tokens`, `MOTIFS_JETONS`, `LIBELLES_MOTIF`.
- Produces: page `/admin/jetons` + onglet « Jetons » dans la nav admin.

- [ ] **Step 1: Implement `JetonsClient`**

- Props : `{ utilisateurs: UtilisateurJetonVue[]; transactions: TransactionVue[] }`.
- Encart règles : « 1 jeton par validation, plafond 10. Les gestes de l'admin ne comptent pas dans le plafond. »
- Formulaire : champ recherche utilisateur (filtrage client), `<select>` utilisateur, champ montant (nombre, 1–1000, signe : un bouton « + Créditer » / « − Débiter » fixe le sens), `<select>` motif alimenté par `MOTIFS_JETONS` avec `LIBELLES_MOTIF`, bouton « Appliquer ».
- Un débit supérieur au solde affiche « Solde insuffisant » sous le formulaire (message de l'API).
- Historique : liste des transactions (utilisateur, montant signé coloré, libellé du motif, recette liée, date), tri antéchronologique.
- Pendant l'appel : bouton désactivé + « Application… » ; après : message « Solde mis à jour. » + `router.refresh()`.

- [ ] **Step 2: Implement the page**

`src/app/admin/jetons/page.tsx` : `await exigerAdmin()` puis charger utilisateurs + 100 dernières transactions côté serveur, mapper vers les vues client (dates → chaînes ISO), rendre `<JetonsClient ... />` avec le titre « Jetons ».

- [ ] **Step 3: Add the nav tab** — `{ href: "/admin/jetons", label: "Jetons" }` dans `ONGLETS`.

- [ ] **Step 4: Verify build and tests** — `npm test` puis `npm run build` → verts.

- [ ] **Step 5: Commit**

```bash
git add src/app/admin/jetons src/components/admin/jetons-client.tsx src/components/admin/onglets-admin.tsx
git commit -m "feat: add admin token management tab"
```

---

### Task 6: Gate final et déploiement

- [ ] **Step 1: Full suite** — `npm test` → tous les fichiers verts.
- [ ] **Step 2: Production build** — `npm run build` → vert.
- [ ] **Step 3: Scope check** — `git diff --stat <base>..HEAD -- src tests package.json prisma/schema.prisma` → uniquement les fichiers des tâches 1 à 5 ; `package.json` et `prisma/schema.prisma` absents.
- [ ] **Step 4: Push** — `git push origin main` → déploiement Vercel automatique.
- [ ] **Step 5: Ledger** — ajouter la section « Post-chantier » dans `.superpowers/sdd/2026-11-24-boutique-communautaire/progress.md`.
