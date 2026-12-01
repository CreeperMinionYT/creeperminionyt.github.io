# Country flag assets

Modern country SVGs are from [lipis/flag-icons](https://github.com/lipis/flag-icons), pinned to commit fe15c16e7463d0c66d6c5730e9d0e832438d98e1, MIT licensed (see LICENSE.flag-icons.txt).

Historical flags are Wikimedia Commons public-domain artwork, retrieved from the pinned [hata source archive](https://github.com/johnmorrisdotca/hata/tree/f806f0fa11920ddf0a81e362bf4c749989f99ead/data-sources/commons):

- [Soviet Union](https://commons.wikimedia.org/wiki/File:Flag_of_the_Soviet_Union.svg) (su.svg)
- [Socialist Federal Republic of Yugoslavia](https://commons.wikimedia.org/wiki/File:Flag_of_Yugoslavia_(1946-1992).svg) (yu.svg)

West Germany uses the same tricolor as the Federal Republic of Germany. Flags represent the listed country, not necessarily the exact historical variant in use during the weapon's introduction year. Unmapped countries display their name only.

Run `python3 scripts/import_country_flags.py` to download missing mapped flags used by the master database. No third-party requests are made by site visitors.
