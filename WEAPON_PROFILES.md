# CreeperMinion Weapon Library

Every weapon entered in the published Phantom Forces Google Sheet gets its own
static, crawlable profile at:

    https://creeperminion.com/weapons/<weapon-id>/

The directory is https://creeperminion.com/weapons/.

## Updating the database

Edit the existing Google Sheet. On GitHub, run **Actions → Sync weapon statistics → Run workflow**;
it also checks four times per day. The workflow downloads the sheet, generates every
individual profile, updates the directory and sitemap, commits the updates, and triggers
GitHub Pages to rebuild. No individual page files need manual editing.

New Primaries and Secondaries appear automatically, using the Slot and Class
columns. Weapon IDs are stable URLs: avoid renaming a weapon's Weapon ID after publication,
because old links would otherwise change.

To regenerate without downloading the sheet, use:

    node scripts/generate_weapon_pages.cjs

To verify that committed pages match the current JSON (without editing):

    node scripts/generate_weapon_pages.cjs --check

## Master spreadsheet schema (27 columns)

The importer matches normalized header names, not column positions. Existing Statistics
display columns and all legacy record keys stay unchanged. The following additional
fields are imported into each weapon record and described in the separate
`supplemental_columns` metadata array:

- Torso Mult → `torso_mult`
- Limb Mult → `limb_mult`
- Penetration → `penetration`
- Fire Modes → `fire_modes`
- Country of Origin → `country_of_origin`
- Year Introduced → `year_introduced` (real-world introduction, not design or development year)
- Weapon Family → `weapon_family`
- Real World Designation → `real_world_designation`
- Previous In-Game Names → `previous_in_game_names`
- Historical Information → `historical_information`
- In-game Notes → `in_game_notes`
- Description → `description`

Year Introduced is a distinct historical concept from Year Designed/Year Developed. Old development headers are not silently interpreted as introduction dates.
Missing cells remain null; numerical text with units and approximate years stays text.
The old `notes` key is a compatibility alias for `in_game_notes` (or legacy Notes
if the new heading is absent). Individual profiles render only Description in their
Overview; Historical Information and In-game Notes remain hidden on profiles.
The Weapon Details grid is a joined 3-over-2 table: country (local SVG flag), year,
prior game names, then family and real-world designation. The Stats section
contains the compact inline block-character diagram and headshot, torso and limb
multipliers, with fire modes and magazine size directly beneath the diagram.
The remaining eight stats fill a two-column grid to its right, including penetration.
A fixed cross-weapon heat scale and hatched missing values are applied directly
in the SVG. Small screens stack the multiplier block above the remaining stats
inside the same bordered panel.
Empty stat and detail fields stay hidden until they have a value. Unknown hit multipliers show an em dash.
The master Sheet is the single source for the site. Its main tab holds every gun's stats, details and description.
Three more tabs feed the build pages, and scripts/update_sheet_tabs.py turns them into JSON on every sync:
Builds (content/builds.json, the setups from the videos, drives /builds/), Alternate Builds (content/alternate-builds.json)
and Videos (content/weapon-videos.json). Guns are named as in the main tab; themes use their labels (Low recoil,
Time to kill, Close quarters...). Each tab must be published to the web. A tab that isn't published is skipped and
the site keeps its current file; a tab with an unknown gun or theme fails the sync before anything goes live.
content/weapon-supplement.json is now empty and kept only for emergency patches: the Sheet always wins.
content/alternate-builds.json holds alternate builds for every primary (by weapon ID) and secondary (by name, class
and rank). A secondary build matches its Sheet row when the name, ignoring accents and punctuation, gives the same
weapon ID, so ŠKORPION VZ.61 links to skorpionvz61. A gun can list several builds, each with a main theme: low-recoil, mobility or ttk (time to kill). A build
can add extra themes in tags: long-range, cqb (close quarters), stealth, hipfire or wallbang. Tags were set from the
slots: long or heavy barrels and high-power scopes are long-range, shotguns and short barrels are cqb, integral
suppressors, SD barrels and subsonic ammo are stealth, a laser or Hera grip in the underbarrel slot is hipfire, and
armor piercing ammo is wallbang. The theme filters on /builds/ match the main theme or any tag. They fill the
Alternate builds list on /builds/ (one collapsible section per category, with search and theme filters) and an
Alternate builds section on each profile. Blank slots stay hidden. The first set was read by hand from a community
loadout sheet's November 2026 builds and tagged low-recoil.
Secondaries are Sheet rows with Slot set to Secondary and Class set to Pistol, Machine Pistol, Revolver or Other.
They get the same profile pages, categories, Rank Planner sections, statistics and shots-to-kill tables as primaries,
listed after the primaries. The first secondary stats came from the Phantom Forces wiki in December 2026. Reload times
older than 2026 on the wiki were left blank, as were values the wiki could not give reliably.
Builds in content/builds.json may also have a theme, tags and a video, the id of an entry in content/weapon-videos.json.
Each video in the Videos tab with builds gets its own page at /builds/<ID>/ (for example /builds/top-5-low-rank-guns/),
with the video, its builds and links to the other video build pages; change the ID column to change the address.
/builds/ shows one tile per video, in the Videos tab's order, linking to those pages. Removed videos' pages are deleted
on the next build (builds/manifest.json lists them).
The thumbnail comes from the Thumbnail column, or from YouTube once the URL is filled in; until then the header is
compact and links to the channel's Videos page. The Videos tab's optional Type column (Video or Short) sets the label.
The optional Date column (2026-12-23) settles duplicates: when two videos have a build with the same parts for the same
gun, All builds and the gun page show only the newest video's build. Each video's own builds page keeps all of its builds.
The optional Status column takes Older for a build from an old script: its tile and page say OLDER, it sorts after
current videos, and its page notes that parts may have changed.
A gun can have several video builds; the second and later get anchors like /builds/#m60e6-2, and the gun's page lists
them all. Blank build stats in the Builds tab show the gun's stock values.
Flags are stored locally in assets/flags/ and imported by scripts/import_country_flags.py
using the country mapping in scripts/country_flags.json. Both sheet sync workflows
import any missing flags before generating profiles. Soviet Union and Yugoslavia
use historical flags. Unmapped countries show text only. See assets/flags/README.md
for pinned sources and licenses.
The Statistics table and global popups retain their existing fields and notes behavior.
Both production import workflows require the expanded header set before publishing,
so a stale CSV export cannot erase supplemental fields. Existing scheduled sync,
thumbnail precedence, stable weapon IDs and page generation are unchanged.

## Editorial content

Descriptions (the Overview on each profile) live in the Sheet's Description column. Most come from CreeperMinion's
own video scripts; the rest are short factual write-ups of the real-world gun and its stock stats. Edit them in the Sheet.

- Stats, unlock ranks, tiers, profile details and Description come from content/weapon-stats.json.
- Armory guns take their video links from weapons.json.
- Videos that feature several guns go in content/weapon-videos.json: a title, a YouTube URL and
  the weapon IDs. Entries with an empty URL stay unpublished. Run the generator after editing.
- Local thumbnails continue following the existing custom > wiki override policy.
- Only listed weapons are published: unentered guns are not invented.
- Change the shared layout in scripts/weapon_page_builder.cjs and run the
  generator again; do not hand-edit generated profile pages.
- Visual styles live in weapons/weapons.css and weapons/profile-panels.css.
- The compact detail/stats renderer lives in scripts/weapon_profile_panels.cjs.
- The directory's search enhancement lives in weapons/library.js.

Removing a gun from the sheet removes its old generated index.html and sitemap
URL on the next sync. If you change an ID, consider making a redirect for the old URL
separately before removing it.

## Shots to kill and the Rank Planner

Profiles with plain-number damage and at least one known hit multiplier show a Shots to kill table: hits on a
100 HP player at the listed max and min damage, for head, body and limb. Pellet shotguns are left out. /ranks/
lists every gun by class, sorted by tier; visitors enter their rank to see the best five unlocked per class and the
next five unlocks. The rank is kept in the browser and in the page address (?rank=25), so it can be shared.

## Similar weapons

The existing card layout shows up to four comparable weapons using relative differences in the nine canonical statistics, a modest class preference and explicit in-game weapon families. Unlock rank and tier do not affect similarity. Matches may cross classes within the same slot. Missing values are not treated as zero; weaker matches are omitted rather than filling the grid arbitrarily. Specific verified sidegrades can be added to `SIMILARITY_OVERRIDES` in `scripts/weapon_page_builder.cjs`; general families are in `WEAPON_FAMILIES`. The Blissey Sheet is a research reference, not a runtime source, and nothing from it is copied. Rankings update automatically on each normal database sync. Recoil, fire mode and other unrecorded mechanics are not modeled.

## Search indexing

The generator maintains sitemap.xml, including the homepage, existing tools,
weapon directory and every published profile. Submit:

    https://creeperminion.com/sitemap.xml

in Google Search Console. Page generation and sitemap submission do not guarantee
that Google will index or rank every weapon page.
