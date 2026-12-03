import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const themes = [
  {
    type: "theme",
    nom: "Rose Printemps",
    description: "Un thème rose doux et chaleureux, parfait pour le printemps.",
    prix: 0,
    metadata: { primary: "#FFB5C2", secondary: "#A8E6CF", accent: "#C9B6E4", background: "#FFF9E6", text: "#3A2E2E" },
  },
  {
    type: "theme",
    nom: "Menthe Fraîche",
    description: "Un thème vert menthe rafraîchissant et apaisant.",
    prix: 3,
    metadata: { primary: "#A8E6CF", secondary: "#FFB5C2", accent: "#C9B6E4", background: "#F0FFF4", text: "#2e5340" },
  },
  {
    type: "theme",
    nom: "Lilas Doux",
    description: "Un thème lilas tendre pour une ambiance cosy.",
    prix: 3,
    metadata: { primary: "#C9B6E4", secondary: "#FFB5C2", accent: "#A8E6CF", background: "#F5F0FF", text: "#43325e" },
  },
  {
    type: "theme",
    nom: "Soleil",
    description: "Un thème chaud et lumineux aux tons dorés.",
    prix: 5,
    metadata: { primary: "#F4A261", secondary: "#E9C46A", accent: "#E76F51", background: "#FFF8F0", text: "#5a3e2b" },
  },
  {
    type: "theme",
    nom: "Nuit",
    description: "Un thème sombre pour cuisiner le soir.",
    prix: 5,
    metadata: { primary: "#6C5B7B", secondary: "#C06C84", accent: "#F67280", background: "#1a1a2e", text: "#e0e0e0" },
  },
];

const accessoires = [
  {
    type: "accessoire",
    nom: "Chapeau de chef",
    description: "Un chapeau de chef pour Miamz.",
    prix: 0,
    metadata: { emoji: "👨‍🍳", position: "tete" },
  },
  {
    type: "accessoire",
    nom: "Lunettes",
    description: "Des lunettes stylées pour Miamz.",
    prix: 2,
    metadata: { emoji: "🤓", position: "tete" },
  },
  {
    type: "accessoire",
    nom: "Couronne",
    description: "Une couronne royale pour Miamz.",
    prix: 5,
    metadata: { emoji: "👑", position: "tete" },
  },
  {
    type: "accessoire",
    nom: "Tablier",
    description: "Un tablier de cuisine pour Miamz.",
    prix: 2,
    metadata: { emoji: "👔", position: "corps" },
  },
  {
    type: "accessoire",
    nom: "Écharpe",
    description: "Une écharpe douillette pour Miamz.",
    prix: 3,
    metadata: { emoji: "🧣", position: "corps" },
  },
  {
    type: "accessoire",
    nom: "Papillon",
    description: "Un papillon coloré pour Miamz.",
    prix: 4,
    metadata: { emoji: "🦋", position: "tete" },
  },
];

async function main() {
  // Supprimer les articles existants (optionnel, pour éviter les doublons)
  // await prisma.boutiqueItem.deleteMany({});

  // Créer les thèmes
  for (const theme of themes) {
    await prisma.boutiqueItem.create({ data: theme });
  }
  console.log(`✅ ${themes.length} thèmes créés`);

  // Créer les accessoires
  for (const acc of accessoires) {
    await prisma.boutiqueItem.create({ data: acc });
  }
  console.log(`✅ ${accessoires.length} accessoires créés`);

  // Créer des packs avec les recettes existantes
  const recipes = await prisma.recipe.findMany({
    where: { isPublic: true, validatedAt: { not: null } },
    select: { id: true, title: true, tags: true },
    take: 20,
  });

  if (recipes.length >= 3) {
    // Pack végétarien
    const veges = recipes.filter((r) => r.tags.some((t) => t.toLowerCase().includes("végé") || t.toLowerCase().includes("vegetarien"))).slice(0, 5);
    if (veges.length >= 2) {
      await prisma.boutiqueItem.create({
        data: {
          type: "pack",
          nom: "Pack Végétarien",
          description: "Une sélection de recettes végétariennes pour varier les plaisirs.",
          prix: 5,
          metadata: { recipeIds: veges.map((r) => r.id) },
        },
      });
      console.log(`✅ Pack Végétarien créé (${veges.length} recettes)`);
    }

    // Pack rapide
    const rapides = recipes.slice(0, Math.min(5, recipes.length));
    await prisma.boutiqueItem.create({
      data: {
        type: "pack",
        nom: "Pack Découverte",
        description: "Une sélection de recettes de la communauté pour bien commencer.",
        prix: 0,
        metadata: { recipeIds: rapides.map((r) => r.id) },
      },
    });
    console.log(`✅ Pack Découverte créé (${rapides.length} recettes)`);
  } else {
    console.log("⚠️ Pas assez de recettes publiques pour créer des packs. Crée d'abord quelques recettes.");
  }

  console.log("🎉 Seed terminé !");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });