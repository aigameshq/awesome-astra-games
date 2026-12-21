import json
import unittest
from unittest.mock import patch

from catalogue import candidate, catalogue_only

GAME = {"slug": "first", "url": "https://example.org/game", "source": "https://example.org"}
DATA = ("100644", "M", "data/games.json")


class CatalogueTest(unittest.TestCase):
    def test_listing_copy_and_art(self):
        second = dict(GAME, slug="second", url="https://example.org/two")
        changes = [DATA, ("100644", "M", "README.md"), ("100644", "M", "docs/game/first/index.html"),
                   ("100644", "A", "docs/play/second/index.html"), ("100644", "A", "docs/game/second/index.html"),
                   ("100644", "M", "data/claims.json"), ("100644", "M", "docs/genre/flight/index.html")]
        self.assertTrue(catalogue_only(changes, [GAME], [GAME, second]))
        self.assertTrue(catalogue_only([DATA], [GAME], [dict(GAME, description="New wording")]))
        for folder in ("shots", "panoramas", "previews"):
            self.assertTrue(catalogue_only([("100644", "M", f"docs/{folder}/first.webp")], [GAME], [GAME]))

    def test_mixed_and_generated_only_changes_require_review(self):
        for path in ("data/curation.json", "data/engagement.json", "scripts/build.mjs", "scripts/ranking.mjs",
                     ".github/workflows/check-pull-request.yml", "tests/published.test.mjs", "docs/_headers",
                     "docs/game/unlisted/index.html", "docs/preview.js", "docs/shots/first.webp\n"):
            self.assertFalse(catalogue_only([DATA, ("100644", "M", path)], [GAME], [GAME]), path)
        self.assertFalse(catalogue_only([("100644", "M", "docs/index.html")], [GAME], [GAME]))

    def test_removals_redirects_and_mode_changes_require_review(self):
        for after in ([], [dict(GAME, slug="different")], [dict(GAME, url="https://example.net")]):
            self.assertFalse(catalogue_only([DATA], [GAME], after))
        for mode, status in (("120000", "A"), ("100755", "M"), ("160000", "A"), ("000000", "D")):
            self.assertFalse(catalogue_only([DATA, (mode, status, "docs/shots/first.webp")], [GAME], [GAME]))

    @patch("catalogue.check_output")
    @patch("catalogue.git")
    def test_only_the_verified_merge_parents_qualify(self, git, api):
        pr = {"number": 10, "base": {"ref": "main", "sha": "base"},
              "head": {"sha": "head", "repo": {"id": 1504125334}}}
        run = {"pull_requests": [pr], "head_sha": "head", "path": ".github/workflows/check-pull-request.yml",
               "id": 1, "run_attempt": 1}
        step = {"name": "Check generated catalogue files", "conclusion": "success"}
        job = {"name": "verify", "head_sha": "head", "conclusion": "success", "steps": [step]}
        api.return_value = json.dumps({"jobs": [job]})
        self.assertIsNone(candidate(dict(run, pull_requests=[])))
        git.side_effect = ["new-base", "base", "", "base new-head"]
        self.assertIsNone(candidate(run))
        self.assertIsNone(candidate(run))
        rows = json.dumps([GAME])
        git.side_effect = ["base", "", "base head", rows, rows, ":100644 100644 a b M\0data/games.json\0"]
        self.assertEqual(candidate(run), 10)
        step["conclusion"] = "skipped"
        api.return_value = json.dumps({"jobs": [job]})
        git.side_effect = ["base"]
        self.assertIsNone(candidate(run))
