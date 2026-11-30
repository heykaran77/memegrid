import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { resetIndex } from "@/lib/catalog";
import { REMOTE_HOST } from "@/lib/remote";

const NAME = /^[a-z0-9][a-z0-9._-]{0,150}\.mp3$/i;
const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const { file, title } = (await request.json().catch(() => ({}))) as { file?: string; title?: string };
  if (!file || !NAME.test(file)) return Response.json({ error: "bad file" }, { status: 400 });

  const res = await fetch(`${REMOTE_HOST}/media/sounds/${file}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) return Response.json({ error: "download failed" }, { status: 502 });
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length || buf.length > MAX_BYTES) return Response.json({ error: "bad size" }, { status: 502 });

  const dir = path.join(process.cwd(), "public", "sounds");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, file), buf);

  const extraPath = path.join(process.cwd(), "data", "extra-titles.json");
  const extra = JSON.parse(await readFile(extraPath, "utf8").catch(() => "{}"));
  extra[file] = String(title ?? file.replace(/\.mp3$/i, "")).slice(0, 200);
  await writeFile(extraPath, JSON.stringify(extra));
  resetIndex();
  return Response.json({ ok: true });
}
