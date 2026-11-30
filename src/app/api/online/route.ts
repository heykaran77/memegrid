import { getIndex } from "@/lib/catalog";
import { searchRemote } from "@/lib/remote";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (!q) return Response.json({ items: [] });
  const [{ byFile }, ...pages] = await Promise.all([
    getIndex(),
    searchRemote(q, 1).catch(() => []),
    searchRemote(q, 2).catch(() => []),
  ]);
  const seen = new Set<string>();
  const items = pages
    .flat()
    .filter((i) => !seen.has(i.f) && seen.add(i.f))
    .map((i) => ({ ...i, saved: byFile.has(i.f) }));
  return Response.json({ items });
}
