import { Suspense } from "react";
import { connection } from "next/server";
import { Soundboard } from "@/components/soundboard";
import { getIndex } from "@/lib/catalog";

async function Sounds() {
  await connection();
  const { docs, catalog } = await getIndex();
  return <Soundboard total={docs.length} categories={Object.keys(catalog.categories)} />;
}

export default function Home() {
  return (
    <Suspense>
      <Sounds />
    </Suspense>
  );
}
