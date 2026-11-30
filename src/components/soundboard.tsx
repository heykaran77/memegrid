"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import {
  IconCheck,
  IconClock,
  IconDownload,
  IconFlame,
  IconLayoutGrid,
  IconPlayerStopFilled,
  IconSearch,
  IconStar,
  IconStarFilled,
  IconMapPin,
  IconTrophy,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Item = { f: string; t: string };
type OnlineItem = Item & { saved: boolean };
type Page = { key: string; items: Item[]; total: number };
type View = { kind: "tab" | "cat"; id: string };

const PAGE = 120;
const FAV_KEY = "memegrid:favorites";
const REMOTE = "https://www.myinstants.com/media/sounds/";

const TABS: { id: string; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "all", label: "All", icon: IconLayoutGrid },
  { id: "popular", label: "Popular", icon: IconTrophy },
  { id: "trending", label: "Trending", icon: IconFlame },
  { id: "india", label: "Popular in India", icon: IconMapPin },
  { id: "recent", label: "Recent", icon: IconClock },
  { id: "favorites", label: "Favorites", icon: IconStar },
];

const srcOf = (file: string, remote: boolean) =>
  remote ? REMOTE + encodeURIComponent(file) : `/sounds/${encodeURIComponent(file)}`;

function postUsage(body: { file?: string; favorites?: string[] }) {
  fetch("/api/usage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {});
}

const syncFavorites = (favorites: string[]) => postUsage({ favorites });

function Bars() {
  return (
    <span className="flex h-3.5 items-end gap-0.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-full w-0.5 origin-bottom animate-[bars_0.7s_ease-in-out_infinite] rounded-full bg-brand"
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </span>
  );
}

function Card({
  title,
  on,
  onPlay,
  corner,
}: {
  title: string;
  on: boolean;
  onPlay: () => void;
  corner: React.ReactNode;
}) {
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onPlay}
        data-active={on || undefined}
        className="flex h-20 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-white/8 bg-card/60 px-3 text-center text-xs font-medium outline-none transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out hover:border-brand/40 hover:bg-brand/10 focus-visible:ring-2 focus-visible:ring-brand active:scale-[0.97] data-active:border-brand/70 data-active:bg-brand/15 data-active:shadow-[0_0_24px_-6px_var(--color-brand)]"
      >
        <span className="line-clamp-2 break-words leading-snug">{title}</span>
        <span className="h-3.5">{on && <Bars />}</span>
      </button>
      {corner}
    </div>
  );
}

const cornerClass =
  "absolute right-1.5 top-1.5 rounded-md p-1 outline-none transition-[opacity,color] duration-150 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand";

export function Soundboard({ total, categories }: { total: number; categories: string[] }) {
  const [query, setQuery] = useState("");
  const [dq, setDq] = useState("");
  const [view, setView] = useState<View>({ kind: "tab", id: "all" });
  const [page, setPage] = useState<Page | null>(null);
  const [version, setVersion] = useState(0);
  const [more, setMore] = useState(false);
  const [online, setOnline] = useState<{ q: string; items: OnlineItem[] | null } | null>(null);
  const [active, setActive] = useState<Set<string>>(new Set());
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const playing = useRef<Map<string, HTMLAudioElement>>(new Map());
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]");
    } catch {}
    queueMicrotask(() => setFavs(new Set(saved)));
    if (saved.length) syncFavorites(saved);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setDq(query), 150);
    return () => clearTimeout(id);
  }, [query]);

  const viewId = view.kind === "cat" ? `cat:${view.id}` : view.id;
  const favList = [...favs].join(",");
  const key = `${viewId}|${dq}|${viewId === "favorites" ? favList : ""}|${version}`;

  const buildUrl = useCallback(
    (offset: number) => {
      const p = new URLSearchParams({ view: viewId, q: dq, offset: String(offset), limit: String(PAGE) });
      if (viewId === "favorites") p.set("files", favList);
      return `/api/sounds?${p}`;
    },
    [viewId, dq, favList],
  );

  useEffect(() => {
    const ctl = new AbortController();
    fetch(buildUrl(0), { signal: ctl.signal })
      .then((r) => r.json())
      .then((d) => setPage({ key, items: d.items, total: d.total }))
      .catch(() => {});
    return () => ctl.abort();
  }, [buildUrl, key]);

  const loading = !page || page.key !== key;
  const items = page?.items ?? [];

  const showMore = async () => {
    if (!page) return;
    setMore(true);
    try {
      const d = await (await fetch(buildUrl(page.items.length))).json();
      setPage({ ...page, items: [...page.items, ...d.items], total: d.total });
    } finally {
      setMore(false);
    }
  };

  const toggleFav = (file: string) => {
    const next = new Set(favs);
    if (!next.delete(file)) next.add(file);
    localStorage.setItem(FAV_KEY, JSON.stringify([...next]));
    syncFavorites([...next]);
    setFavs(next);
  };

  const mark = (file: string, on: boolean) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (on) next.add(file);
      else next.delete(file);
      return next;
    });

  const play = useCallback((file: string, remote = false) => {
    playing.current.get(file)?.pause();
    const audio = new Audio(srcOf(file, remote));
    const done = () => {
      if (playing.current.get(file) === audio) playing.current.delete(file);
      mark(file, false);
    };
    audio.onended = done;
    audio.onerror = done;
    playing.current.set(file, audio);
    mark(file, true);
    if (!remote) postUsage({ file });
    audio.play().catch(done);
  }, []);

  const stopAll = useCallback(() => {
    playing.current.forEach((a) => a.pause());
    playing.current.clear();
    setActive(new Set());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = document.activeElement === searchRef.current;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        stopAll();
        searchRef.current?.blur();
      } else if (e.code === "Space" && !typing && e.target === document.body) {
        e.preventDefault();
        stopAll();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stopAll]);

  const searchOnline = async () => {
    const q = dq.trim();
    setOnline({ q, items: null });
    try {
      const d = await (await fetch(`/api/online?q=${encodeURIComponent(q)}`)).json();
      setOnline({ q, items: d.items });
    } catch {
      setOnline({ q, items: [] });
    }
  };

  const save = async (item: OnlineItem) => {
    setSaving((s) => new Set(s).add(item.f));
    try {
      const res = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: item.f, title: item.t }),
      });
      if (res.ok) {
        setOnline((o) =>
          o ? { ...o, items: o.items?.map((i) => (i.f === item.f ? { ...i, saved: true } : i)) ?? null } : o,
        );
        setVersion((v) => v + 1);
      }
    } finally {
      setSaving((s) => {
        const n = new Set(s);
        n.delete(item.f);
        return n;
      });
    }
  };

  const select = (next: View) => {
    setView(next);
    setOnline(null);
  };

  const onlineItems = online && online.q === dq.trim() ? online.items : undefined;

  return (
    <div className="relative flex flex-1 flex-col">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--color-brand)_14%,transparent),transparent)]"
      />
      <header className="sticky top-0 z-10 border-b border-white/5 bg-background/80 backdrop-blur-md">
        <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="size-12" />
            <h1 className="font-[family-name:var(--font-brand)] text-3xl leading-none tracking-tight">
              Memegrid
            </h1>
            <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">{total}</span>
          </div>

          <ul className="order-3 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] md:order-none md:w-auto [&::-webkit-scrollbar]:hidden">
            {TABS.map(({ id, label, icon: Icon }) => {
              const on = view.kind === "tab" && view.id === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => select({ kind: "tab", id })}
                    aria-current={on ? "page" : undefined}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand ${
                      on ? "bg-brand/15 text-brand" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-4" /> {label}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="relative min-w-44 flex-1 md:ml-auto md:max-w-xs">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2 opacity-50" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sounds"
              aria-label="Search sounds"
              className="[&_input]:pl-8 [&_input]:pr-8"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
              >
                <IconX className="size-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded border border-white/10 px-1.5 text-[10px] text-muted-foreground">
                /
              </kbd>
            )}
          </div>
        </nav>

        <div className="mx-auto flex w-full max-w-6xl gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((c) => {
            const on = view.kind === "cat" && view.id === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => select(on ? { kind: "tab", id: "all" } : { kind: "cat", id: c })}
                aria-pressed={on}
                className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs capitalize outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand ${
                  on
                    ? "border-brand bg-brand text-primary-foreground"
                    : "border-white/10 text-muted-foreground hover:border-brand/40 hover:text-foreground"
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28">
        {!loading && items.length === 0 ? (
          <p className="mt-16 text-center text-sm text-muted-foreground">
            {viewId === "favorites" && !dq ? "Star a sound to find it here." : "Nothing found here."}
          </p>
        ) : (
          <div
            className={`grid grid-cols-2 gap-2.5 transition-opacity duration-150 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 ${
              loading ? "opacity-50" : ""
            }`}
          >
            {items.map(({ f, t }) => {
              const fav = favs.has(f);
              return (
                <Card
                  key={f}
                  title={t}
                  on={active.has(f)}
                  onPlay={() => play(f)}
                  corner={
                    <button
                      type="button"
                      onClick={() => toggleFav(f)}
                      aria-label={fav ? "Remove favorite" : "Add favorite"}
                      aria-pressed={fav}
                      className={`${cornerClass} ${
                        fav
                          ? "text-brand opacity-100"
                          : "text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100 pointer-coarse:opacity-60"
                      }`}
                    >
                      {fav ? <IconStarFilled className="size-4" /> : <IconStar className="size-4" />}
                    </button>
                  }
                />
              );
            })}
          </div>
        )}

        {page && page.items.length < page.total && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={showMore} loading={more}>
              Show more ({page.total - page.items.length})
            </Button>
          </div>
        )}

        {dq.trim() && !loading && (
          <section className="mt-10 border-t border-white/5 pt-6">
            {onlineItems === undefined ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <p className="text-sm text-muted-foreground">Not finding it? Look on myinstants.com.</p>
                <Button variant="outline" onClick={searchOnline}>
                  <IconWorld /> Search the web for &ldquo;{dq.trim()}&rdquo;
                </Button>
              </div>
            ) : onlineItems === null ? (
              <p className="text-center text-sm text-muted-foreground">Searching…</p>
            ) : onlineItems.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground">Nothing found online either.</p>
            ) : (
              <>
                <h2 className="mb-3 text-sm text-muted-foreground">From the web</h2>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {onlineItems.map((it) => (
                    <Card
                      key={it.f}
                      title={it.t}
                      on={active.has(it.f)}
                      onPlay={() => play(it.f, !it.saved)}
                      corner={
                        it.saved ? (
                          <span className={`${cornerClass} text-brand`} aria-label="Saved">
                            <IconCheck className="size-4" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => save(it)}
                            disabled={saving.has(it.f)}
                            aria-label="Save to library"
                            className={`${cornerClass} text-muted-foreground hover:text-brand disabled:opacity-40`}
                          >
                            <IconDownload className="size-4" />
                          </button>
                        )
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <Button
        onClick={stopAll}
        disabled={active.size === 0}
        aria-label="Stop all sounds"
        className="fixed bottom-6 right-6 z-20 size-14 rounded-full shadow-[0_8px_30px_-6px_var(--color-brand)] transition-[transform,opacity] duration-150 ease-out active:scale-95 disabled:opacity-40 disabled:shadow-none sm:size-14 [&_svg:not([class*='size-'])]:size-6"
      >
        <IconPlayerStopFilled />
      </Button>
    </div>
  );
}
