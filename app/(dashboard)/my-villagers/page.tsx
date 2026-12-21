import { Suspense } from "react";
import { VillagersCollectionView } from "@/components/villagers/villagers-collection-view";

export const instant = false;

export default function MyVillagersPage() {
  return (
    <Suspense fallback={null}>
      <VillagersCollectionView category="my_villagers" />
    </Suspense>
  );
}