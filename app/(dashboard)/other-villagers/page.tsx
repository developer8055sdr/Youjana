import { Suspense } from "react";
import { VillagersCollectionView } from "@/components/villagers/villagers-collection-view";

export const instant = false;

export default function OtherVillagersPage() {
  return (
    <Suspense fallback={null}>
      <VillagersCollectionView category="other_villagers" />
    </Suspense>
  );
}