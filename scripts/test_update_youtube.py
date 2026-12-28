import json
import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch, MagicMock
from urllib.error import HTTPError

import update_youtube as feed


class VideoRefreshTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / 'feed.json'
        self.original = '{"featured":{"id":"WGuXSNV8Vak","title":"Previous upload"}}'
        self.path.write_text(self.original)
        self.enterContext(patch.object(feed, 'OUT', self.path))
        self.sleep = self.enterContext(patch.object(feed.time, 'sleep'))
        self.request = self.enterContext(patch.object(feed, 'urlopen'))

    def test_recovers_after_outage(self):
        reply = MagicMock()
        reply.__enter__.return_value.read.return_value = b"""
          <feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
            <yt:playlistId>UULFmqJ0S7ETaFqZtKOoJoD1yw</yt:playlistId>
            <entry><yt:videoId>Bs9qGUM0R7U</yt:videoId><title>New upload</title></entry>
          </feed>"""
        self.request.side_effect = [HTTPError(feed.FEED, 503, 'Busy', {}, None), reply]
        feed.main()
        self.assertEqual(json.loads(self.path.read_text())['featured']['title'], 'New upload')
        self.sleep.assert_called_once_with(5)

    def test_rejects_shorts_feed(self):
        self.request.return_value.__enter__.return_value.read.return_value = b"""
          <feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
            <yt:playlistId>UUSHmqJ0S7ETaFqZtKOoJoD1yw</yt:playlistId>
            <entry><yt:videoId>WGuXSNV8Vak</yt:videoId><title>Short</title></entry>
          </feed>"""
        with self.assertRaisesRegex(ValueError, 'Videos playlist'):
            feed.main()
        self.assertEqual(self.path.read_text(), self.original)

    def test_outage_preserves_file(self):
        self.request.side_effect = TimeoutError()
        feed.main()
        self.assertEqual(self.request.call_count, 4)
        self.assertEqual(self.path.read_text(), self.original)

    def test_archive_keeps_old_uploads_and_adds_new(self):
        self.path.write_text(json.dumps({'featured': {'id': 'WGuXSNV8Vak', 'title': 'Previous upload'},
            'uploads': [{'id': 'WGuXSNV8Vak', 'title': 'Previous upload', 'published': '2026-01-01T00:00:00+00:00'}]}))
        self.request.return_value.__enter__.return_value.read.return_value = b"""
          <feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
            <yt:playlistId>UULFmqJ0S7ETaFqZtKOoJoD1yw</yt:playlistId>
            <entry><yt:videoId>Bs9qGUM0R7U</yt:videoId><title>New upload</title><published>2026-12-01T00:00:00+00:00</published></entry>
          </feed>"""
        feed.main()
        uploads = json.loads(self.path.read_text())['uploads']
        self.assertEqual([u['id'] for u in uploads], ['Bs9qGUM0R7U', 'WGuXSNV8Vak'])

    def test_bad_configuration_still_fails(self):
        self.request.side_effect = HTTPError(feed.FEED, 403, 'Forbidden', {}, None)
        with self.assertRaises(HTTPError):
            feed.main()
        self.sleep.assert_not_called()
