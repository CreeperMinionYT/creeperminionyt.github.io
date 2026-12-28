#!/usr/bin/env python3
"""Refresh the wide homepage card from the channel's Videos playlist, and keep an archive of
every upload seen (uploads) for the Videos page and the gun pages.
The two vertical Shorts are curated in content/latest-videos.json.
"""
import datetime as dt
import json
import re
import time
from http.client import IncompleteRead
from urllib.error import HTTPError, URLError
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'content' / 'latest-videos.json'
CHANNEL_ID = 'UCmqJ0S7ETaFqZtKOoJoD1yw'
VIDEOS = 'UULF' + CHANNEL_ID[2:]
FEED = f'https://www.youtube.com/feeds/videos.xml?playlist_id={VIDEOS}'
NS = {'atom': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
VIDEO_ID = re.compile(r'^[A-Za-z0-9_-]{11}$')


class TemporaryOutage(Exception):
    """The last successful feed can be served until the next refresh."""


def get(url):
    req = Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; CreeperMinionSiteFeed/1.0)', 'Accept': 'application/xml,application/json'})
    for delay in (5, 15, 40, None):
        try:
            with urlopen(req, timeout=25) as response:
                return response.read()
        except HTTPError as exc:
            if exc.code not in (408, 429, 500, 502, 503, 504):
                raise
            reason = f'HTTP {exc.code}'
            exc.close()
        except (URLError, TimeoutError, ConnectionError, IncompleteRead) as exc:
            reason = type(exc).__name__
        if delay is None:
            raise TemporaryOutage(reason)
        print(f'YouTube unavailable ({reason}). Retrying in {delay}s.', flush=True)
        time.sleep(delay)


def latest_feed_items():
    tree = ET.fromstring(get(FEED))
    if tree.findtext('yt:playlistId', '', NS) != VIDEOS:
        raise ValueError('Expected the channel Videos playlist')
    entries = []
    for node in tree.findall('atom:entry', NS):
        video_id = node.findtext('yt:videoId', '', NS)
        title = node.findtext('atom:title', '', NS).strip()
        published = node.findtext('atom:published', '', NS)
        if VIDEO_ID.fullmatch(video_id) and title:
            entries.append({'id': video_id, 'title': title, 'published': published})
    entries.sort(key=lambda e: e['published'], reverse=True)
    if not entries:
        raise ValueError('YouTube feed returned no usable public uploads')
    return entries


ARCHIVE_LIMIT = 400


def merge_uploads(previous, entries):
    """Keep every upload seen so far. The feed only lists the latest 15, so the archive grows over time."""
    seen = {}
    for item in list(previous or []) + entries:
        if VIDEO_ID.fullmatch(str(item.get('id', ''))) and item.get('title'):
            seen[item['id']] = {'id': item['id'], 'title': item['title'], 'published': item.get('published', '')}
    return sorted(seen.values(), key=lambda e: e['published'], reverse=True)[:ARCHIVE_LIMIT]


def refresh(previous):
    entries = latest_feed_items()
    latest = entries[0]
    updated = dict(previous)
    updated['uploads'] = merge_uploads(previous.get('uploads'), entries)
    updated['channel_id'] = CHANNEL_ID
    updated['featured'] = {'id': latest['id'], 'title': latest['title'], 'type': 'video'}
    updated['source'] = 'youtube-videos-playlist; shorts-pinned'

    # Don't commit or redeploy when nothing changed (including the timestamp).
    comparable = ('featured', 'shorts', 'source', 'channel_id', 'uploads')
    if all(updated.get(k) == previous.get(k) for k in comparable):
        print('Video data unchanged; no write needed')
        return
    updated['updated_utc'] = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    OUT.write_text(json.dumps(updated, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f"Refreshed homepage feed: {updated['featured']['title']}")


def main():
    previous = json.loads(OUT.read_text(encoding='utf-8'))
    try:
        refresh(previous)
    except TemporaryOutage as exc:
        featured = previous.get('featured') or {}
        if not VIDEO_ID.fullmatch(featured.get('id') or '') or not featured.get('title'):
            raise
        print(f'::warning::YouTube unavailable after four attempts ({exc}). Keeping the previous feed until the next refresh.')


if __name__ == '__main__':
    main()
