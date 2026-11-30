import html, json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

# usage: crawl.py urls.txt  -> merges titles into /tmp/mi/titles.json and ordered files per url into /tmp/mi/pages.json
OUT = "/tmp/mi"
os.makedirs(OUT, exist_ok=True)
PAT = re.compile(r"'((?:[^'\\]|\\.)*)',\s*'https://www\.myinstants\.com/[a-z]{2}/instant/[^']*',\s*'(/media/sounds/[^']+\.mp3)'")

def load(name):
    p = f"{OUT}/{name}"
    return json.load(open(p)) if os.path.exists(p) else {}

def fetch(url):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
        except Exception:
            time.sleep(1 + i)
    return ""

def parse(body):
    out = []
    for t, p in PAT.findall(body):
        t = html.unescape(t.replace("\\'", "'")).strip()
        out.append((os.path.basename(p), t))
    return out

titles, pages = load("titles.json"), load("pages.json")
urls = [u for u in open(sys.argv[1]).read().split() if u not in pages]
def work(u):
    return u, parse(fetch(u))
with ThreadPoolExecutor(8) as ex:
    for u, items in ex.map(work, urls):
        pages[u] = [f for f, _ in items]
        for f, t in items:
            titles.setdefault(f, t)
json.dump(titles, open(f"{OUT}/titles.json", "w"))
json.dump(pages, open(f"{OUT}/pages.json", "w"))
print(len(urls), "urls;", len(titles), "titles")
