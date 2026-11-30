import json, urllib.parse as up

# Builds data/titles.json and data/catalog.json from crawl.py output in /tmp/mi.
SRC = "/tmp/mi"
LIST_MAP = {"best_of_all_time": "popular", "trending": "trending", "trending/in": "india", "index/in": "india", "recent": "recent"}

titles = json.load(open(f"{SRC}/titles.json"))
pages = json.load(open(f"{SRC}/pages.json"))
cats, lists = {}, {"popular": [], "trending": [], "recent": [], "india": []}
for url, files in pages.items():
    path = url.partition("/en/")[2].partition("?")[0].rstrip("/")
    if path.startswith("categories/"):
        cats.setdefault(up.unquote(path.split("/", 1)[1]).replace("&", "and"), []).extend(files)
    elif path in LIST_MAP:
        lists[LIST_MAP[path]].extend(files)

dedupe = lambda xs: [f for f in dict.fromkeys(xs) if f in titles]
json.dump(titles, open("data/titles.json", "w"), separators=(",", ":"), ensure_ascii=False)
json.dump(
    {"categories": {k: dedupe(v) for k, v in sorted(cats.items())}, "lists": {k: dedupe(v) for k, v in lists.items()}},
    open("data/catalog.json", "w"), separators=(",", ":"),
)
print(len(titles), {k: len(v) for k, v in cats.items()}, {k: len(v) for k, v in lists.items()})
