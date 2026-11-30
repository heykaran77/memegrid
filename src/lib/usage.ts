import { mkdir, readFile, readdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { resetIndex } from "@/lib/catalog";

const DAY = 24 * 60 * 60 * 1000;
export const WINDOW_DAYS = 30;
export const MIN_USES = 3;

type Usage = { trackingStart: number; lastPrune: number; favorites: string[]; plays: Record<string, number[]> };

const dataDir = path.join(process.cwd(), "data");
const usagePath = path.join(dataDir, "usage.json");
const prunedPath = path.join(dataDir, "pruned.json");
const soundsDir = path.join(process.cwd(), "public", "sounds");
const NAME = /^[a-z0-9][a-z0-9._-]{0,150}\.(mp3|wav|ogg|m4a)$/i;

// Serialize read-modify-write cycles so concurrent plays don't clobber each other.
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function load(): Promise<Usage> {
  try {
    return JSON.parse(await readFile(usagePath, "utf8"));
  } catch {
    return { trackingStart: Date.now(), lastPrune: 0, favorites: [], plays: {} };
  }
}

async function save(u: Usage) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(usagePath, JSON.stringify(u));
}

const recent = (times: number[] | undefined, now: number) =>
  (times ?? []).filter((t) => t > now - WINDOW_DAYS * DAY);

export function recordPlay(file: string) {
  if (!NAME.test(file)) return Promise.resolve();
  return locked(async () => {
    const u = await load();
    const now = Date.now();
    u.plays[file] = [...recent(u.plays[file], now), now];
    await save(u);
  });
}

export function setFavorites(files: string[]) {
  return locked(async () => {
    const u = await load();
    u.favorites = files.filter((f) => typeof f === "string" && NAME.test(f)).slice(0, 5000);
    await save(u);
  });
}

// A sound is removed when, after a full month of tracking (counted from the later of
// when tracking began and when the file was added), it was played fewer than MIN_USES
// times in the last 30 days. Favorites are never removed.
export function prune(dry: boolean) {
  return locked(async () => {
    const u = await load();
    const now = Date.now();
    const keep = new Set(u.favorites);
    const files = (await readdir(soundsDir).catch(() => [] as string[])).filter((f) => NAME.test(f));
    const doomed: string[] = [];
    for (const f of files) {
      if (keep.has(f)) continue;
      const added = (await stat(path.join(soundsDir, f))).mtimeMs;
      if (now - Math.max(u.trackingStart, added) < WINDOW_DAYS * DAY) continue;
      if (recent(u.plays[f], now).length < MIN_USES) doomed.push(f);
    }
    if (!dry && doomed.length) {
      for (const f of doomed) {
        await unlink(path.join(soundsDir, f)).catch(() => {});
        delete u.plays[f];
      }
      const log = JSON.parse(await readFile(prunedPath, "utf8").catch(() => "[]"));
      const date = new Date(now).toISOString().slice(0, 10);
      await writeFile(prunedPath, JSON.stringify([...log, ...doomed.map((file) => ({ file, date }))]));
      resetIndex();
    }
    if (!dry) {
      u.lastPrune = now;
      await save(u);
    }
    const eligibleFrom = new Date(u.trackingStart + WINDOW_DAYS * DAY).toISOString().slice(0, 10);
    return { dry, removed: dry ? 0 : doomed.length, wouldRemove: dry ? doomed.length : 0, eligibleFrom, sample: doomed.slice(0, 10) };
  });
}

export async function pruneIfDue() {
  const u = await locked(load);
  if (Date.now() - u.lastPrune < DAY) return;
  await locked(async () => {
    const fresh = await load();
    fresh.lastPrune = Date.now();
    await save(fresh);
  });
  await prune(false);
}
