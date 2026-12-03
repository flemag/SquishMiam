import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import OnboardingClient from "@/components/onboarding/onboarding-client";
import { normaliserTailleFoyer, objectifDepuisValeur } from "@/lib/profil";

export default async function OnboardingPage() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) redirect("/connexion");

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { householdSize: true, goal: true, onboarded: true },
  });

  // Si déjà onboardé, rediriger vers le plan
  if (user?.onboarded) redirect("/plan");

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <OnboardingClient
        householdSize={normaliserTailleFoyer(user?.householdSize ?? 1)}
        goal={objectifDepuisValeur(user?.goal ?? "equilibre")}
      />
    </main>
  );
}