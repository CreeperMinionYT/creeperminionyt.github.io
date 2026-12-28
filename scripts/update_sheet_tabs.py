#!/usr/bin/env python3
"""CreeperMinion — import the Builds, Alternate Builds and Videos tabs of the master Sheet.

The Sheet is the single source for the site. Each tab is published as CSV and turned into
the JSON the page generator reads:
    Builds           -> content/builds.json
    Alternate Builds -> content/alternate-builds.json
    Videos           -> content/weapon-videos.json

Usage:
    python scripts/update_sheet_tabs.py --base-url "https://docs.google.com/.../pub" \
        --builds-gid 1001 --alternate-gid 1002 --videos-gid 1003
    python scripts/update_sheet_tabs.py --builds-csv b.csv --alternate-csv a.csv --videos-csv v.csv

A tab that can't be downloaded (not published yet) is skipped and its JSON file kept as it is,
so the site never loses builds because of a publishing setting. A tab that downloads but has
bad rows (unknown gun, unknown theme) fails the run, so a typo never reaches the site.
Weapons are named as in the main tab and matched by the same ID rule as the stats importer.
"""
from __future__ import annotations
import argparse, csv, io, json, re, sys, unicodedata
from pathlib import Path
from urllib.error import URLError, HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
STATS = ROOT / 'content' / 'weapon-stats.json'
OUT = {
    'builds': ROOT / 'content' / 'builds.json',
    'alternate': ROOT / 'content' / 'alternate-builds.json',
    'videos': ROOT / 'content' / 'weapon-videos.json',
}
THEMES = {'low-recoil': 'Low recoil', 'mobility': 'Mobility', 'ttk': 'Time to kill',
          'long-range': 'Long range', 'cqb': 'Close quarters', 'stealth': 'Stealth',
          'hipfire': 'Hipfire', 'wallbang': 'Wallbang'}
SLOTS = ['optics', 'barrel', 'underbarrel', 'other', 'ammo']


def slug(name):
    """Weapon ID: the stats importer's rule, with accents ignored (ŠKORPION -> skorpion)."""
    name = unicodedata.normalize('NFD', str(name)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '', name.lower())


def key(header):
    return re.sub(r'[\s_-]+', ' ', (header or '').strip().casefold())


def rows(text):
    reader = csv.DictReader(io.StringIO(text.lstrip('\ufeff')))
    out = []
    for raw in reader:
        row = {key(k): (v or '').strip() for k, v in raw.items() if k}
        if any(row.values()):
            out.append(row)
    return out


def number(val):
    if re.fullmatch(r'[-+]?\d+(?:\.\d+)?', val.replace(',', '')):
        f = float(val.replace(',', ''))
        return int(f) if f.is_integer() else f
    return val


def theme(val, where):
    """Accept a theme's label (Time to kill) or key (ttk), any case."""
    v = val.strip().casefold()
    for k, label in THEMES.items():
        if v in (k, label.casefold()):
            return k
    raise ValueError(f'Unknown build theme {val!r} in {where}. Use one of: ' + ', '.join(THEMES.values()))


def tags(val, where):
    return [theme(t, where) for t in re.split(r'[,;/]', val) if t.strip()]


def slots(row, keys):
    return {k: (row.get(k) or None) for k in keys}


def weapon_index():
    weapons = json.loads(STATS.read_text(encoding='utf-8'))['weapons']
    return {w['id']: w for w in weapons}


def build_builds(data, weapons, videos):
    by_title = {slug(v['title']): v['id'] for v in videos} | {slug(v['id']): v['id'] for v in videos}
    builds = []
    for n, r in enumerate(data, start=2):
        where = f'Builds row {n}'
        wid = slug(r.get('weapon', ''))
        if wid not in weapons:
            raise ValueError(f'Unknown weapon {r.get("weapon")!r} in {where}')
        # Secondaries have no underbarrel slot.
        keys = [k for k in SLOTS if k != 'underbarrel'] if weapons[wid].get('slot') == 'Secondary' else SLOTS
        b = {'weapon': wid, 'slots': slots(r, keys)}
        missing = [k for k in keys if not b['slots'][k]]
        if missing:
            raise ValueError(f'{where} is missing ' + ', '.join(missing) + ' (write Default for a stock part)')
        stats = {}
        for k, col in (('damage', 'build damage'), ('headshot', 'build headshot'), ('torso', 'build torso'),
                       ('magazine', 'build magazine'), ('fire_rate', 'build fire rate')):
            if r.get(col):
                stats[k] = number(r[col])
        b['stats'] = stats
        if r.get('range note'):
            b['range_note'] = r['range note']
        if r.get('theme'):
            b['theme'] = theme(r['theme'], where)
        if r.get('tags'):
            b['tags'] = tags(r['tags'], where)
        if r.get('video'):
            vid = by_title.get(slug(r['video']))
            if not vid:
                raise ValueError(f'Unknown video {r["video"]!r} in {where}; add it to the Videos tab first')
            b['video'] = vid
        hide = [x.strip() for x in re.split(r'[,;]', r.get('hide stock comparison', '')) if x.strip()]
        if hide:
            b['no_stock_comparison'] = hide
        builds.append(b)
    return builds


def build_alternate(data, weapons):
    primaries, secondaries = {}, {}
    for n, r in enumerate(data, start=2):
        where = f'Alternate Builds row {n}'
        name = r.get('weapon', '')
        wid = slug(name)
        slot = (r.get('slot') or '').casefold() or (weapons.get(wid, {}).get('slot', '').casefold())
        build = {'theme': theme(r.get('theme') or 'Low recoil', where)}
        if r.get('tags'):
            build['tags'] = tags(r['tags'], where)
        if slot == 'secondary':
            build['slots'] = {k: (r.get(k) or None) for k in SLOTS if k != 'underbarrel'}
            w = weapons.get(wid)
            g = secondaries.setdefault(wid, {
                'name': name,
                'class': r.get('class') or (w or {}).get('class') or 'Other',
                'rank': number(r['unlock rank']) if r.get('unlock rank') else (w or {}).get('unlock_rank'),
                'builds': []})
            g['builds'].append(build)
        else:
            if wid not in weapons:
                raise ValueError(f'Unknown weapon {name!r} in {where}')
            build['slots'] = slots(r, SLOTS)
            primaries.setdefault(wid, {'weapon': wid, 'builds': []})['builds'].append(build)
    return list(primaries.values()), list(secondaries.values())


def video_date(text, where):
    """The Videos tab's Date as YYYY-MM-DD; Sheets may export it as M/D/YYYY."""
    text = text.strip()
    m = re.fullmatch(r'(\d{4})-(\d{1,2})-(\d{1,2})', text) or re.fullmatch(r'(\d{1,2})/(\d{1,2})/(\d{4})', text)
    if not m:
        raise ValueError(f'{where}: Date must look like 2026-12-23, not {text!r}')
    y, mo, d = (m[1], m[2], m[3]) if len(m[1]) == 4 else (m[3], m[1], m[2])
    return f'{int(y):04d}-{int(mo):02d}-{int(d):02d}'


def build_videos(data, weapons):
    videos = []
    for n, r in enumerate(data, start=2):
        where = f'Videos row {n}'
        title = r.get('title') or r.get('video')
        if not title:
            raise ValueError(f'{where} has no title')
        ids = []
        for name in re.split(r',', r.get('weapons', '')):
            if name.strip():
                wid = slug(name)
                if wid not in weapons:
                    raise ValueError(f'Unknown weapon {name.strip()!r} in {where}')
                ids.append(wid)
        vid = r.get('id') or re.sub(r'[^a-z0-9]+', '-', title.casefold()).strip('-')
        url = r.get('url', '')
        if url and not url.startswith('https://'):
            raise ValueError(f'{where}: video links must start with https://')
        v = {'title': title, 'url': url, 'weapons': ids, 'id': vid}
        if r.get('thumbnail'):
            v['thumbnail'] = r['thumbnail']
        kind = (r.get('type') or '').strip().casefold()
        if kind:
            if kind not in ('video', 'short'):
                raise ValueError(f'{where}: Type must be Video or Short, not {r["type"]!r}')
            v['kind'] = kind
        status = (r.get('status') or '').strip().casefold()
        if status:
            if status != 'older':
                raise ValueError(f'{where}: Status must be Older or blank, not {r["status"]!r}')
            v['status'] = status
        if r.get('date'):
            v['date'] = video_date(r['date'], where)
        videos.append(v)
    return videos


def fetch(url):
    try:
        req = Request(url, headers={'User-Agent': 'CreeperMinionStatsImporter/1.0'})
        with urlopen(req, timeout=25) as resp:
            text = resp.read().decode('utf-8-sig')
    except (HTTPError, URLError, TimeoutError) as err:
        print(f'Skipped {url}: {err}', file=sys.stderr)
        return None
    # An unpublished tab can answer with an HTML sign-in or error page instead of CSV.
    if text.lstrip().startswith('<'):
        print(f'Skipped {url}: not a published CSV', file=sys.stderr)
        return None
    return text


def write(path, about_default, payload):
    about = about_default
    if path.exists():
        try:
            about = json.loads(path.read_text(encoding='utf-8')).get('about', about_default)
        except ValueError:
            pass
    data = ({'about': about} if about else {}) | payload
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Updated {path.relative_to(ROOT)}')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--base-url', help='Published Sheet URL ending in /pub')
    p.add_argument('--builds-gid'), p.add_argument('--alternate-gid'), p.add_argument('--videos-gid')
    p.add_argument('--builds-csv'), p.add_argument('--alternate-csv'), p.add_argument('--videos-csv')
    a = p.parse_args()
    if a.base_url and not a.base_url.startswith('https://'):
        p.error('Only HTTPS sources accepted')

    def source(name):
        path, gid = getattr(a, name + '_csv'), getattr(a, name + '_gid')
        if path:
            return Path(path).read_text(encoding='utf-8-sig')
        if a.base_url and gid:
            return fetch(f'{a.base_url}?gid={gid}&single=true&output=csv')
        return None

    weapons = weapon_index()
    texts = {n: source(n) for n in ('videos', 'builds', 'alternate')}
    if texts['videos'] is not None:
        videos = build_videos(rows(texts['videos']), weapons)
        write(OUT['videos'], '', {'videos': videos})
    videos = json.loads(OUT['videos'].read_text(encoding='utf-8'))['videos']
    if texts['builds'] is not None:
        write(OUT['builds'], "CreeperMinion's setups from the videos, read from in-game loadout screens.",
              {'builds': build_builds(rows(texts['builds']), weapons, videos)})
    if texts['alternate'] is not None:
        prim, sec = build_alternate(rows(texts['alternate']), weapons)
        write(OUT['alternate'], 'Alternate builds for every gun.', {'primaries': prim, 'secondaries': sec})


if __name__ == '__main__':
    main()
