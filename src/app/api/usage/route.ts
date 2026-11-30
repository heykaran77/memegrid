import { isSameOrigin } from "@/lib/guard";
import { recordPlay, setFavorites } from "@/lib/usage";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { file?: string; favorites?: string[] };
  if (typeof body.file === "string") await recordPlay(body.file);
  if (Array.isArray(body.favorites)) await setFavorites(body.favorites);
  return Response.json({ ok: true });
}
