"""Build a public, first-party search snapshot from the repository sitemap.
No HTTP requests, credentials, visitor data or private catalogue files.
Run from repository root: python research/blackline-search/build_site_index.py
Review the output before committing; the deployed snapshot is independent of D1.
"""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "blackline-cad.org"

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_title = False
        self.title = []
        self.description = ""
        self.robots = ""
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "title":
            self.in_title = True
        if tag == "meta":
            name = attrs.get("name", "").lower()
            if name == "description":
                self.description = attrs.get("content", "")
            if name == "robots":
                self.robots += attrs.get("content", "")
    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
    def handle_data(self, text):
        if self.in_title:
            self.title.append(text)

def build(root):
    entries = ET.parse(root / "sitemap.xml").getroot().findall("{*}url/{*}loc")
    rows = []
    seen = set()
    for entry in entries:
        url = (entry.text or "").strip()
        p = urlsplit(url)
        if p.scheme != "https" or p.netloc != ORIGIN or p.query or p.fragment:
            continue
        parts = p.path.strip("/").split("/")
        if any(part in {".", ".."} or "\\" in part for part in parts):
            continue
        relative = p.path.strip("/")
        if not relative or p.path.endswith("/"):
            choices = [root / relative / "index.html"]
        else:
            choices = [root / (relative + ".html"), root / relative / "index.html"]
        file = next((x for x in choices if x.is_file() and x.resolve().is_relative_to(root.resolve())), None)
        if file is None:
            continue
        meta = Metadata()
        meta.feed(file.read_text(encoding="utf-8"))
        title = " ".join("".join(meta.title).split())
        desc = " ".join(meta.description.split())
        if not title or not desc or "noindex" in meta.robots.lower() or url in seen:
            continue
        rows.append({"url": url, "title": title[:280], "content": desc[:850]})
        seen.add(url)
    return rows

if __name__ == "__main__":
    rows = build(ROOT)
    if not rows:
        raise SystemExit("No indexable pages found; previous snapshot preserved")
    out = ROOT / "lib/blackline-public-index.mjs"
    out.write_text("// Public page metadata from repository HTML; not a full-web index.\nexport const siteRows = " + json.dumps(rows, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    print(f"Indexed {len(rows)} public pages: {out}")
