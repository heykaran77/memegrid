import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

export type Doc = { file: string; title: string; norm: string; compact: string; tokens: string[] };
export type Catalog = { categories: Record<string, string[]>; lists: Record<string, string[]> };
export type Index = { docs: Doc[]; byFile: Map<string, Doc>; catalog: Catalog };

const root = process.cwd();
const EXT = /\.(mp3|wav|ogg|m4a)$/i;

export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

async function readJson<T>(rel: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(root, rel), "utf8"));
  } catch {
    return fallback;
  }
}

async function build(): Promise<Index> {
  const [titles, extra, catalog, files] = await Promise.all([
    readJson<Record<string, string>>("data/titles.json", {}),
    readJson<Record<string, string>>("data/extra-titles.json", {}),
    readJson<Catalog>("data/catalog.json", { categories: {}, lists: {} }),
    readdir(path.join(root, "public", "sounds")).catch(() => [] as string[]),
  ]);
  const known = { ...titles, ...extra };
  const docs: Doc[] = files
    .filter((f) => EXT.test(f))
    .map((file) => {
      const title = known[file] ?? file.replace(EXT, "").replace(/[-_]+/g, " ");
      const norm = normalize(title);
      return { file, title, norm, compact: norm.replace(/ /g, ""), tokens: norm.split(" ") };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
  return { docs, byFile: new Map(docs.map((d) => [d.file, d])), catalog };
}

// Rebuild automatically when the data files change, so catalog updates need no restart.
async function stamp() {
  const times = await Promise.all(
    ["catalog.json", "titles.json", "extra-titles.json"].map((f) =>
      stat(path.join(root, "data", f)).then((s) => s.mtimeMs, () => 0),
    ),
  );
  return times.join(":");
}

const g = globalThis as { __memegridIndex?: { stamp: string; index: Promise<Index> } };
export async function getIndex() {
  const s = await stamp();
  if (g.__memegridIndex?.stamp !== s) g.__memegridIndex = { stamp: s, index: build() };
  return g.__memegridIndex.index;
}
export const resetIndex = () => {
  g.__memegridIndex = undefined;
};
