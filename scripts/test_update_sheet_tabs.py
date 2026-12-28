"""Tests for importing the Builds, Alternate Builds and Videos tabs."""
import unittest

from update_sheet_tabs import build_alternate, build_builds, build_videos, rows, slug

WEAPONS = {'ak12': {'id': 'ak12', 'slot': 'Primary', 'class': 'Assault Rifle', 'unlock_rank': 0},
           'skorpionvz61': {'id': 'skorpionvz61', 'slot': 'Secondary', 'class': 'Machine Pistol', 'unlock_rank': 87}}
VIDEOS = [{'id': 'top5', 'title': 'Top 5 Guns', 'url': '', 'weapons': []}]


class SheetTabTests(unittest.TestCase):
    def test_slug_ignores_accents_and_punctuation(self):
        self.assertEqual(slug('ŠKORPION VZ.61'), 'skorpionvz61')

    def test_builds_take_labels_and_link_videos(self):
        data = rows('Weapon,Theme,Tags,Optics,Barrel,Underbarrel,Other,Ammo,Build Damage,Build Magazine,Video\n'
                    'AK-12,Time to kill,"Stealth, cqb",Dot,Default,Grip,Default,AP,34 → 20,30,Top 5 Guns\n')
        b, = build_builds(data, WEAPONS, VIDEOS)
        self.assertEqual(b['weapon'], 'ak12')
        self.assertEqual(b['theme'], 'ttk')
        self.assertEqual(b['tags'], ['stealth', 'cqb'])
        self.assertEqual(b['stats'], {'damage': '34 → 20', 'magazine': 30})
        self.assertEqual(b['video'], 'top5')

    def test_secondary_builds_have_no_underbarrel(self):
        b, = build_builds(rows('Weapon,Optics,Barrel,Underbarrel,Other,Ammo\nŠKORPION VZ.61,Dot,Default,,Default,AP\n'), WEAPONS, VIDEOS)
        self.assertNotIn('underbarrel', b['slots'])

    def test_video_dates_accept_sheet_formats(self):
        v = build_videos(rows('ID,Title,Date\na1,A,2026-12-23\nb2,B,8/5/2026\n'), WEAPONS)
        self.assertEqual([x['date'] for x in v], ['2026-12-23', '2026-08-05'])
        with self.assertRaisesRegex(ValueError, 'Date must look like'):
            build_videos(rows('ID,Title,Date\na1,A,soon\n'), WEAPONS)

    def test_video_status_marks_older_scripts(self):
        v, = build_videos(rows('ID,Title,Status\na1,A,Older\n'), WEAPONS)
        self.assertEqual(v['status'], 'older')
        with self.assertRaisesRegex(ValueError, 'Status must be Older'):
            build_videos(rows('ID,Title,Status\na1,A,maybe\n'), WEAPONS)

    def test_bad_rows_fail_loudly(self):
        with self.assertRaisesRegex(ValueError, 'Unknown weapon'):
            build_builds(rows('Weapon,Optics,Barrel,Underbarrel,Other,Ammo\nNOPE,a,b,c,d,e\n'), WEAPONS, VIDEOS)
        with self.assertRaisesRegex(ValueError, 'missing ammo'):
            build_builds(rows('Weapon,Optics,Barrel,Underbarrel,Other,Ammo\nAK-12,a,b,c,d,\n'), WEAPONS, VIDEOS)
        with self.assertRaisesRegex(ValueError, 'Unknown build theme'):
            build_alternate(rows('Weapon,Slot,Theme\nAK-12,Primary,Speedy\n'), WEAPONS)

    def test_alternate_builds_group_by_gun(self):
        data = rows('Weapon,Slot,Class,Unlock Rank,Theme,Tags,Optics,Barrel,Underbarrel,Other,Ammo\n'
                    'AK-12,Primary,,,Low recoil,,Dot,,Grip,Default,AP\n'
                    'AK-12,Primary,,,Mobility,,Dot,,Grip,Default,AP\n'
                    'ŠKORPION VZ.61,Secondary,,,Low recoil,,OKP-7,Default,,Default,Default\n'
                    'BOXY BUSTER,Secondary,Pistol,inf,Low recoil,,Sight,Mod,,Drum,Milk\n')
        prim, sec = build_alternate(data, WEAPONS)
        self.assertEqual(len(prim), 1)
        self.assertEqual([b['theme'] for b in prim[0]['builds']], ['low-recoil', 'mobility'])
        self.assertIsNone(prim[0]['builds'][0]['slots']['barrel'])
        self.assertEqual(sec[0]['class'], 'Machine Pistol')
        self.assertEqual(sec[0]['rank'], 87)
        self.assertNotIn('underbarrel', sec[0]['builds'][0]['slots'])
        self.assertEqual((sec[1]['name'], sec[1]['rank']), ('BOXY BUSTER', 'inf'))

    def test_videos_need_https_and_known_guns(self):
        v, = build_videos(rows('Title,URL,Weapons\nMy Video,https://youtu.be/x,AK-12\n'), WEAPONS)
        self.assertEqual((v['id'], v['weapons']), ('my-video', ['ak12']))
        with self.assertRaisesRegex(ValueError, 'https'):
            build_videos(rows('Title,URL\nX,http://example.com\n'), WEAPONS)

    def test_video_type_marks_shorts(self):
        v, = build_videos(rows('Title,URL,Type\nA Build,,Short\n'), WEAPONS)
        self.assertEqual(v['kind'], 'short')
        with self.assertRaisesRegex(ValueError, 'Video or Short'):
            build_videos(rows('Title,Type\nA,Reel\n'), WEAPONS)


if __name__ == '__main__':
    unittest.main()
