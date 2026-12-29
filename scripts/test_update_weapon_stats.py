"""Regression tests for the master spreadsheet import contract."""
import csv
import io
import unittest

from update_weapon_stats import slug, apply_supplement, FIELDS, SUPPLEMENTAL_FIELDS, read_csv, supplemental_columns

BASE = [h for h, _, _, _ in FIELDS]
EXTRA = [h for h, _, _ in SUPPLEMENTAL_FIELDS]

def sheet(headers, records):
    buf = io.StringIO(newline='')
    writer = csv.DictWriter(buf, fieldnames=headers)
    writer.writeheader()
    writer.writerows(records)
    return buf.getvalue()

class ImportTests(unittest.TestCase):
    def test_ids_drop_accents(self):
        self.assertEqual(slug('MJÖLNIR ASR'), 'mjolnirasr')

    def test_expanded_reordered_headers_and_types(self):
        headers = list(reversed(BASE + EXTRA + ['Weapon ID']))
        row = {'Weapon': 'Example Gun', 'Weapon ID': 'stable-id', 'Rating': 'a',
               'Unlock Rank': '0', 'Fire Rate': '650 II', 'Headshot Mult': '1.40x',
               'Torso Mult': '1.20x', 'Limb Mult': '1', 'Penetration': '1.5',
               'Fire Modes': 'Auto / Semi',
               'Country of Origin': 'Example Country', 'Weapon Family': 'Example Family',
               'Year Introduced': 'circa 1945',
               'Real World Designation': 'Example designation', 'Previous In-Game Names': 'Old name',
               'Historical Information': 'First line\nSecond line', 'In-game Notes': 'Creator note',
               'Description': 'Separate description'}
        # Mimic the actual leading space in the Range header.
        headers = [' Range' if h == 'Range' else h for h in headers]
        row[' Range'] = '160'
        a, = read_csv(sheet(headers, [row, {'Slot': 'Secondary'}]), require_expanded_schema=True)
        self.assertEqual(a['id'], 'stableid')
        self.assertEqual(a['rating'], 'A')
        self.assertEqual(a['unlock_rank'], 0)
        self.assertEqual(a['range'], 160)
        self.assertEqual(a['fire_rate'], '650 II')
        self.assertEqual(a['torso_mult'], '1.20x')
        self.assertEqual(a['limb_mult'], 1)
        self.assertEqual(a['penetration'], 1.5)
        self.assertEqual(a['fire_modes'], 'Auto / Semi')
        self.assertEqual(a['year_introduced'], 'circa 1945')
        self.assertNotIn('year_designed', a)
        self.assertEqual(a['historical_information'], 'First line\nSecond line')
        self.assertEqual(a['notes'], 'Creator note')
        self.assertEqual(a['in_game_notes'], a['notes'])
        self.assertEqual(a['description'], 'Separate description')
        self.assertIsNone(a['max_damage'])
        self.assertEqual(len(supplemental_columns()), 12)
        self.assertEqual(len(BASE), 15)

    def test_legacy_notes_and_blank_values(self):
        a, = read_csv(sheet(BASE + ['Notes'], [{'Weapon': 'Example', 'Notes': 'Legacy'}]))
        self.assertEqual(a['notes'], 'Legacy')
        self.assertEqual(a['in_game_notes'], 'Legacy')
        self.assertIsNone(a['country_of_origin'])
        self.assertIsNone(a['year_introduced'])
        with self.assertRaisesRegex(ValueError, 'Missing required columns'):
            read_csv(sheet(BASE, [{'Weapon': 'Example'}]), require_expanded_schema=True)

    def test_new_notes_column_is_authoritative(self):
        a, = read_csv(sheet(BASE + EXTRA + ['Notes'], [{'Weapon': 'Example', 'Notes': 'Legacy'}]))
        self.assertEqual(a['notes'], '')
        self.assertIsNone(a['in_game_notes'])

    def test_numeric_year_and_preserved_text(self):
        a, b = read_csv(sheet(BASE + EXTRA, [{'Weapon': 'A', 'Year Introduced': '1947'},
                                            {'Weapon': 'B', 'Year Introduced': '1970s'}]))
        self.assertEqual(a['year_introduced'], 1947)
        self.assertEqual(b['year_introduced'], '1970s')

    def test_year_introduced_is_not_legacy_development_year(self):
        for legacy in ('Year Designed', 'Year Developed'):
            headers = [legacy if h == 'Year Introduced' else h for h in BASE + EXTRA]
            source = sheet(headers, [{'Weapon': 'A', legacy: '1947'}])
            with self.assertRaisesRegex(ValueError, 'Missing required columns: Year Introduced'):
                read_csv(source, require_expanded_schema=True)
            a, = read_csv(source)
            self.assertIsNone(a['year_introduced'])
        a, b = read_csv(sheet(BASE + EXTRA, [
            {'Weapon': 'A', 'Year Introduced': '1949'}, {'Weapon': 'B'}]),
            require_expanded_schema=True)
        self.assertEqual(a['year_introduced'], 1949)
        self.assertIsNone(b['year_introduced'])
        self.assertNotIn('year_designed', a)

    def test_supplement_never_overrides_the_sheet(self):
        records = read_csv(sheet(BASE + EXTRA, [
            {'Weapon': 'A', 'Max Damage': '35'},
            {'Weapon': 'B', 'Max Damage': '36', 'Fire Modes': 'Semi'}]))
        fix = {'max_damage': {'sheet': 35, 'correct': 34}}
        a, b = apply_supplement(records, {
            'fill': {'a': {'fire_modes': 'Auto, Semi', 'source': 'x'}, 'b': {'fire_modes': 'Auto'}},
            'corrections': {'a': fix, 'b': fix}})
        self.assertEqual((a['fire_modes'], a['max_damage']), ('Auto, Semi', 34))
        self.assertEqual((b['fire_modes'], b['max_damage']), ('Semi', 36))
        self.assertNotIn('source', a)

    def test_invalid_input(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate weapon ID'):
            read_csv(sheet(BASE, [{'Weapon': 'A-1'}, {'Weapon': 'A1'}]))
        with self.assertRaisesRegex(ValueError, 'Invalid Rating'):
            read_csv(sheet(BASE, [{'Weapon': 'A', 'Rating': 'X'}]))
        with self.assertRaisesRegex(ValueError, 'Duplicate column heading'):
            read_csv(sheet(BASE + [' range '], [{'Weapon': 'A'}]))
        with self.assertRaisesRegex(ValueError, 'Missing required columns'):
            read_csv(sheet(['Weapon'], [{'Weapon': 'A'}]))

if __name__ == '__main__':
    unittest.main()
