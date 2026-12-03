# Refonte liste de courses mobile — design

Date : 2026-11-24
Statut : proposé

## Intention

La liste de courses est la liste la plus consultée et la plus dense de l'app.
Sur mobile, avec 20-40 articles, l'expérience actuelle (checkbox 16 px, édition
inline serrée, articles cochés qui restent en place) est fatigante. On s'inspire
de Bring! et AnyList pour rendre la consultation et la manipulation agréables.

## Objectifs

- Barre de progression en haut : « X / Y cochés » avec barre visuelle.
- Cases à cocher 48 px avec feedback visuel immédiat (✓ animé).
- Articles cochés descendent automatiquement dans une section « Cochés » en bas,
  grisés et repliables.
- Sections par rayon pliables, avec compteur « cochés/total ».
- Bouton flottant « + Ajouter » toujours visible en bas à droite.
- Swipe gauche → éditer, swipe droit → supprimer (gestes tactiles).
- Quantité en badge à droite du nom, plus lisible.
- État vide amélioré avec illustration et CTA.

## Non-objectifs

- Pas de changement d'API ni de schéma.
- Pas de réorganisation des données côté serveur.
- Pas de mode hors-ligne.

## Design

### Structure visuelle

```
┌─────────────────────────────┐
│ 🛒 Liste de courses         │
│ Semaine du 24 nov           │
│ ████████░░░░  12 / 24       │  ← barre de progression
├─────────────────────────────┤
│ ▼ Épicerie · 3/5            │  ← section pliable
│   ☐ Pâtes · 500 g           │
│   ☑ Riz · 250 g  (coché)    │
│   ☐ Farine · 1 kg           │
├─────────────────────────────┤
│ ▼ Légumes · 1/4             │
│   ☐ Courgettes · 3 pièce    │
│   ...                       │
├─────────────────────────────┤
│ ▼ Cochés (8)                │  ← section repliable
│   ☑ Pâtes · 500 g           │
│   ...                       │
└─────────────────────────────┘
   [+]  ← FAB fixe en bas à droite
```

### Comportement

1. **Progression** : `cochés / total` calculé côté client, barre CSS.
2. **Cochage** : optimiste (déjà en place), l'article glisse vers « Cochés »
   avec une animation transform/opacity.
3. **Sections** : `<details>` natif pour rayons et « Cochés », état `open`
   par défaut pour les rayons, fermé pour « Cochés ».
4. **Swipe** : sur mobile uniquement (`@media (pointer: coarse)` ou touch events),
   swipe droit révèle l'action « Supprimer », swipe gauche « Modifier ».
   Sur desktop, les boutons restent visibles.
5. **FAB** : `fixed bottom-4 right-4 z-30`, ouvre le formulaire d'ajout.
6. **Quantité** : badge `bg-[#A8E6CF]/30 text-[#2e5340]` à droite, taille 13 px.
7. **Checkbox** : 44×44 px tap target (pas 16 px), avec animation ✓.

### Anti-objectifs

- Pas de swipe sur desktop (boutons visibles).
- Pas de changement de la logique de génération depuis le plan.
- Pas de suppression de la possibilité d'édition inline (elle reste accessible).

## Ce qui reste au bâtisseur

Couleurs exactes des badges, durée de l'animation, seuil de swipe (50 px),
texte de l'état vide, icône du FAB.
