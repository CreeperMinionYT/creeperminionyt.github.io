#!/usr/bin/env python3
"""CreeperMinion — import a published Google Sheets CSV into the site's canonical JSON.

Usage after publishing just the weapon-data tab of Google Sheets to the web:
    python scripts/update_weapon_stats.py --url "https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"

Or import an exported CSV locally:
    python scripts/update_weapon_stats.py --csv exported.csv
Existing display columns and JSON keys stay stable. Supplemental fields from the
expanded master sheet are imported without adding new visible Statistics columns.
Never overwrite data with inferred Phantom Forces values.
"""
from __future__ import annotations
import argparse, csv, io, json, re, unicodedata
from pathlib import Path
from urllib.request import urlopen, Request
ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'content' / 'weapon-stats.json'
SUPPLEMENT = ROOT / 'content' / 'weapon-supplement.json'
FIELDS = [
    ('Thumbnail', 'thumbnail', 'image', False),
    ('Weapon', 'weapon', 'text', False),
    ('Rating', 'rating', 'tier', False),  # OPTIONAL: subjective F/D/C/B/A/S grade
    ('Unlock Rank', 'unlock_rank', 'number', False),
    ('Slot', 'slot', 'text', False),
    ('Class', 'class', 'text', False),
    ('Max Damage', 'max_damage', 'number', True),
    ('Min Damage', 'min_damage', 'number', True),
    ('Headshot Mult', 'headshot_mult', 'number', True),
    ('Range', 'range', 'number', True),
    ('Fire Rate', 'fire_rate', 'number', True),
    ('Muzzle Velocity', 'muzzle_velocity', 'number', True),
    ('Magazine Size', 'magazine_size', 'number', True),
    ('Reload Speed', 'reload_speed', 'number', True),
    ('Walk Speed', 'walk_speed', 'number', True),
]
# All expanded sheet fields are stored, but not placed in the display columns list.
SUPPLEMENTAL_FIELDS = [
    ('Torso Mult', 'torso_mult', 'number'),
    ('Limb Mult', 'limb_mult', 'number'),
    ('Penetration', 'penetration', 'number'),
    ('Fire Modes', 'fire_modes', 'text'),
    ('Country of Origin', 'country_of_origin', 'text'),
    ('Year Introduced', 'year_introduced', 'number'),
    ('Weapon Family', 'weapon_family', 'text'),
    ('Real World Designation', 'real_world_designation', 'text'),
    ('Previous In-Game Names', 'previous_in_game_names', 'text'),
    ('Historical Information', 'historical_information', 'text'),
    ('In-game Notes', 'in_game_notes', 'text'),
    ('Description', 'description', 'text'),
]
# Lower reload times are generally advantageous; rank is acquisition, not performance.
LOWER_BETTER = {'reload_speed'}
OPTIONAL_FIELDS = {'Rating'}  # Keep sync working before the Rating column is added.
def normalize_header(name):
    # Columns may be moved; normalize case, surrounding whitespace and separators.
    key = re.sub(r'[\s_-]+', ' ', name.strip().casefold())
    return key

def column_map(fieldnames):
    cols = {}
    for name in fieldnames:
        key = normalize_header(name or '')
        if not key:
            continue
        if key in cols:
            raise ValueError(f'Duplicate column heading: {name!r}')
        cols[key] = name
    return cols

def cell(row, cols, header):
    return (row.get(cols.get(normalize_header(header))) or '').strip()

def parse_value(val, kind):
    if not val:
        return None
    if kind == 'number':
        clean = val.replace(',', '')
        # Preserve display units, ranges, approximate years and nonnumeric annotations.
        if re.fullmatch(r'[-+]?\d+(?:\.\d+)?', clean):
            f = float(clean)
            return int(f) if f.is_integer() else f
    return val

def supplemental_columns():
    return [{'key': key, 'label': header, 'type': kind}
            for header, key, kind in SUPPLEMENTAL_FIELDS]

def slug(name):
    """Weapon ID: letters and digits only, accents dropped (MJÖLNIR ASR -> mjolnirasr)."""
    name = unicodedata.normalize('NFD', str(name)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '', name.lower())

def local_thumbnail(weapon_id):
    """Own artwork > bulk-imported art; no Sheet changes needed for replacements."""
    for kind in ('custom', 'wiki'):
        for ext in ('.webp', '.png', '.jpg', '.jpeg'):
            image = ROOT / 'assets' / 'thumbnails' / kind / f'{weapon_id}{ext}'
            if image.is_file():
                return f'/assets/thumbnails/{kind}/{weapon_id}{ext}'
    return None

def read_csv(text, require_expanded_schema=False):
    reader = csv.DictReader(io.StringIO(text.lstrip('\ufeff')))
    if not reader.fieldnames:
        raise ValueError('No header row found')
    cols = column_map(reader.fieldnames)
    missing = [header for header, _, _, _ in FIELDS
               if header not in OPTIONAL_FIELDS and normalize_header(header) not in cols]
    if require_expanded_schema:
        missing += [header for header, _, _ in SUPPLEMENTAL_FIELDS
                    if normalize_header(header) not in cols]
    if missing:
        raise ValueError('Missing required columns: ' + ', '.join(missing))
    output = []
    seen = set()
    for row in reader:
        name = cell(row, cols, 'Weapon')
        if not name: continue
        explicit = cell(row, cols, 'Weapon ID')
        id_ = slug(explicit or name)
        if not id_: raise ValueError(f'Empty weapon ID for {name!r}')
        if id_ in seen: raise ValueError(f'Duplicate weapon ID {id_!r} (row: {name})')
        seen.add(id_)
        item = {'id': id_}
        for header, key, kind, _ in FIELDS:
            val = cell(row, cols, header)
            if key == 'rating':
                # Grade values use a six-level tier system, not the old 1-3 stars.
                grade = val.upper()
                if grade and grade not in {'F', 'D', 'C', 'B', 'A', 'S'}:
                    raise ValueError(f'Invalid Rating {val!r} for {name}. Use F, D, C, B, A or S (or leave blank).')
                item[key] = grade or None
            else:
                item[key] = parse_value(val, kind)
        for header, key, kind in SUPPLEMENTAL_FIELDS:
            # A legacy Notes heading is accepted only when In-game Notes is absent.
            source = 'Notes' if key == 'in_game_notes' and normalize_header(header) not in cols else header
            item[key] = parse_value(cell(row, cols, source), kind)
        # Existing Armory/Compare/wheel popups and profiles read notes.
        # Preserve this compatibility alias; Description is a separate field.
        item['notes'] = item['in_game_notes'] or ''
        output.append(item)
    if not output: raise ValueError('No weapon rows found')
    return output

def apply_supplement(records, supplement):
    """Fill blank Sheet cells. Corrections stop applying once the Sheet value changes."""
    fill, corrections = supplement.get('fill', {}), supplement.get('corrections', {})
    for item in records:
        for key, val in fill.get(item['id'], {}).items():
            if key in item and item[key] in (None, ''):
                item[key] = val
        for key, change in corrections.get(item['id'], {}).items():
            if item.get(key) == change['sheet']:
                item[key] = change['correct']
    return records

def main():
    p = argparse.ArgumentParser()
    source = p.add_mutually_exclusive_group(required=True)
    source.add_argument('--url', help='Published public CSV URL from Google Sheets')
    source.add_argument('--csv', help='Path to local CSV export')
    p.add_argument('--sheet-link', help='Optional public view URL of your Google Sheet')
    p.add_argument('--require-expanded-schema', action='store_true',
                   help='Reject a stale or incomplete published header before updating production data')
    args = p.parse_args()
    if args.url:
        if not args.url.startswith('https://'):
            p.error('Only HTTPS sources accepted')
        request = Request(args.url, headers={'User-Agent': 'CreeperMinionStatsImporter/1.0'})
        with urlopen(request, timeout=25) as resp:
            csv_text = resp.read().decode('utf-8-sig')
    else: csv_text = Path(args.csv).read_text(encoding='utf-8-sig')
    records = read_csv(csv_text, require_expanded_schema=args.require_expanded_schema)
    if SUPPLEMENT.exists():
        apply_supplement(records, json.loads(SUPPLEMENT.read_text(encoding='utf-8')))
    # Custom files always take priority. Wiki files fill blanks; explicit Sheet images remain valid.
    for item in records:
        local = local_thumbnail(item['id'])
        if local and (local.startswith('/assets/thumbnails/custom/') or not item['thumbnail']):
            item['thumbnail'] = local
    # Reuse the existing public Sheet link unless explicitly overridden.
    previous_link = ''
    if OUTPUT.exists():
        try: previous_link = json.loads(OUTPUT.read_text(encoding='utf-8')).get('sheet_url', '')
        except (OSError, ValueError): pass
    config = {
        'schema_version': 1,
        'description': 'CreeperMinion Phantom Forces — canonical weapon statistics',
        'source': 'Published Google Sheet' if args.url else 'Exported spreadsheet CSV',
        'sheet_url': args.sheet_link or previous_link,
        'columns': [
            {'key': key, 'label': ('Unlock' if key == 'unlock_rank' else 'Tier' if key == 'rating' else header), 'type': kind,
             'heatmap': heatmap, 'better': ('lower' if key in LOWER_BETTER else 'higher')}
            for header, key, kind, heatmap in FIELDS
        ],
        'supplemental_columns': supplemental_columns(),
        'weapons': records
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Updated {OUTPUT} with {len(records)} weapons')
if __name__ == '__main__': main()
