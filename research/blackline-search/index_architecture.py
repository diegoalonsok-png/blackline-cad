"""From repo root run python research/blackline-search/index_architecture.py > additions.sql.
Apply to the shared SEARCH_DB after d1-schema.sql. Adds missing public URLs only.
No requests, external packages, credentials, books or visitor records.
"""
from pathlib import Path
import sqlite3
import re
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
LABELS = {
    'plans/work': 'Architecture · floor plans',
    'plans/obra': 'Arquitectura · plantas y planos',
    'blocks/category': 'CAD blocks',
    'blocks/categoria': 'Bloques CAD',
}


def entries():
    for section in ('plans', 'blocks'):
        tree = ElementTree.parse(ROOT / f'sitemap-{section}-pages.xml')
        for node in tree.findall('./{*}url/{*}loc'):
            url = (node.text or '').strip()
            match = re.fullmatch(r'https://blackline-cad\.org/([a-z]+/[a-z]+)/([a-z0-9-]+)/?', url)
            if match and match[1] in LABELS:
                yield url, match[2].replace('-', ' ').title(), LABELS[match[1]]


def generate():
    db = sqlite3.connect(':memory:')
    db.executescript(Path(__file__).with_name('d1-schema.sql').read_text())
    rows = sorted(set(entries()))
    if not rows:
        raise ValueError('Empty sitemap selection')
    statements = []
    for url, name, label in rows:
        values = db.execute('SELECT quote(?),quote(?),quote(?)', (url, name+' · '+label, label)).fetchone()
        statements.append('INSERT INTO search_documents_fts(url,title,content) SELECT '
                          + ','.join(values) + ' WHERE NOT EXISTS(SELECT 1 FROM search_documents_fts WHERE url='
                          + values[0] + ');')
    script = '\n'.join(statements)
    db.executescript(script)
    db.executescript(script)
    count = db.execute('SELECT count(*) FROM search_documents_fts').fetchone()[0]
    if count != len(rows):
        raise ValueError('Duplicates in source or generated index')
    return script


if __name__ == '__main__':
    print(generate())
