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

## Editorial content

- Stats, unlock ranks, tiers and notes come from content/weapon-stats.json.
- Video links come from curated entries in weapons.json.
- Local thumbnails continue following the existing custom > wiki override policy.
- Only listed weapons are published: unentered guns are not invented.
- Change the shared layout in scripts/weapon_page_builder.cjs and run the
  generator again; do not hand-edit generated profile pages.
- Visual styles live in weapons/weapons.css.
- The directory's search enhancement lives in weapons/library.js.

Removing a gun from the sheet removes its old generated index.html and sitemap
URL on the next sync. If you change an ID, consider making a redirect for the old URL
separately before removing it.

## Similar weapons

The existing four-card section ranks comparable weapons using relative differences in the nine canonical statistics, with a modest class preference and curated in-game weapon families. Unlock rank and tier do not affect similarity. Matches may cross classes within the same slot. Missing values are not treated as zero, and sparse records are not filled with arbitrary unlock-rank neighbors. Specific verified sidegrades can be added to `SIMILARITY_OVERRIDES` in `scripts/weapon_page_builder.cjs`; general families are in `WEAPON_FAMILIES`. The Blissey Sheet is a research reference, not a runtime source; no community builds or commentary are copied. Rankings update automatically on each normal database sync. Recoil, fire mode and other unrecorded mechanics are not modeled.

## Search indexing

The generator maintains sitemap.xml, including the homepage, existing tools,
weapon directory and every published profile. Submit:

    https://creeperminion.com/sitemap.xml

in Google Search Console. Page generation and sitemap submission do not guarantee
that Google will index or rank every weapon page.
