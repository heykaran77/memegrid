
export const REMOTE_HOST = "https://www.myinstants.com";
const PAT = /'((?:[^'\\]|\\.)*)',\s*'https:\/\/www\.myinstants\.com\/[a-z]{2}\/instant\/[^']*',\s*'\/media\/sounds\/([^']+\.mp3)'/g;

const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const unescapeHtml = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => entities[m] ?? m);

export async function searchRemote(q: string, page: number) {
  const url = `${REMOTE_HOST}/en/search/?name=${encodeURIComponent(q)}&page=${page}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return [];
  const body = await res.text();
  const out: { f: string; t: string }[] = [];
  for (const m of body.matchAll(PAT)) out.push({ f: m[2], t: unescapeHtml(m[1].replace(/\\'/g, "'")).trim() });
  return out;
}
