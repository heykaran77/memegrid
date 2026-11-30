import { getIndex, type Doc } from "@/lib/catalog";
import { search } from "@/lib/search";
import { pruneIfDue } from "@/lib/usage";

export async function GET(request: Request) {
  void pruneIfDue().catch(() => {});
  const sp = new URL(request.url).searchParams;
  const view = sp.get("view") ?? "all";
  const q = sp.get("q") ?? "";
  const offset = Math.max(0, Number(sp.get("offset")) || 0);
  const limit = Math.min(240, Math.max(1, Number(sp.get("limit")) || 120));
  const { docs, byFile, catalog } = await getIndex();

  const pick = (files: string[]) => files.map((f) => byFile.get(f)).filter((d): d is Doc => !!d);
  let base: Doc[];
  if (view === "all") base = docs;
  else if (view === "favorites") base = pick((sp.get("files") ?? "").split(",").slice(0, 500));
  else if (view.startsWith("cat:")) base = pick(catalog.categories[view.slice(4)] ?? []);
  else base = pick(catalog.lists[view] ?? []);

  const result = q.trim() ? search(base, q.slice(0, 80)) : base;
  return Response.json({
    total: result.length,
    items: result.slice(offset, offset + limit).map((d) => ({ f: d.file, t: d.title })),
  });
}
