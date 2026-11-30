import { normalize, type Doc } from "@/lib/catalog";

// Bounded Levenshtein: returns max+1 as soon as the distance must exceed max.
function lev(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

function tokenScore(qt: string, doc: Doc): number {
  let best = 0;
  for (const t of doc.tokens) {
    if (t === qt) return 10;
    if (t.startsWith(qt)) best = Math.max(best, 7);
    else if (qt.length >= 3 && t.includes(qt)) best = Math.max(best, 4);
  }
  if (best) return best;
  if (qt.length >= 3 && doc.compact.includes(qt)) return 3;
  if (qt.length >= 4) {
    const max = qt.length >= 7 ? 2 : 1;
    for (const t of doc.tokens) {
      const d = lev(qt, t, max);
      if (d <= max) best = Math.max(best, 3 - d * 0.5);
    }
  }
  return best;
}

// Docs matching every word come first; for multi-word queries, partial matches follow.
export function search(docs: Doc[], query: string): Doc[] {
  const qTokens = normalize(query).split(" ").filter(Boolean);
  if (!qTokens.length) return docs;
  const phrase = qTokens.join(" ");
  const strict: [number, Doc][] = [];
  const related: [number, Doc][] = [];
  for (const doc of docs) {
    let total = 0;
    let matched = 0;
    for (const qt of qTokens) {
      const s = tokenScore(qt, doc);
      if (s > 0) {
        matched++;
        total += s;
      }
    }
    if (!matched) continue;
    let score = total - doc.norm.length * 0.05;
    if (doc.norm === phrase) score += 40;
    else if (doc.norm.startsWith(phrase)) score += 15;
    else if (doc.norm.includes(phrase)) score += 10;
    if (matched === qTokens.length) strict.push([score + 20, doc]);
    else if (qTokens.length > 1) related.push([score, doc]);
  }
  const rank = (xs: [number, Doc][]) => xs.sort((a, b) => b[0] - a[0]).map(([, d]) => d);
  return [...rank(strict), ...rank(related)];
}
