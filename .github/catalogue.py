"""Classify a successful PR using Git objects only, without checking out the PR."""
import json
import os
from pathlib import Path
import re
from subprocess import check_output

SOURCES = {"data/games.json", "data/play-info.json", "data/claims.json", "data/cinema-art.json"}
ART = re.compile(r"docs/(shots|previews|panoramas)/[a-z0-9-]+\.webp")
GENERATED = re.compile(
    r"README\.md|docs/(games\.json|sitemap\.xml|"
    r"(404|index|cinema|cloud|pixel|press|licenses|contact/index)\.html|"
    r"genre/[a-z0-9-]+/index\.html)"
)
PAGE = re.compile(r"docs/(game|play)/([a-z0-9-]+)/index\.html")


def catalogue_only(changes, before, after):
    games = {game["slug"]: game for game in after}
    # A listing can gain artwork or new wording. Removing it, changing its
    # destination or switching its source requires a human review.
    if len(games) != len(after):
        return False
    for old in before:
        new = games.get(old["slug"])
        if not new or any(old.get(k) != new.get(k) for k in ("url", "source", "genre", "maker_url")):
            return False

    content = False
    for mode, status, path in changes:
        if mode != "100644" or status not in {"A", "M"}:
            return False
        if path in SOURCES or ART.fullmatch(path):
            content = True
        elif status == "M" and GENERATED.fullmatch(path):
            continue
        else:
            page = PAGE.fullmatch(path)
            if not page or page[2] not in games:
                return False
    return content


def git(*args):
    return check_output(["git", *args], encoding="utf-8")


def changes():
    # No path filters, rename folding or API pagination limits.
    fields = git("diff", "--no-renames", "--raw", "-z", "HEAD", "FETCH_HEAD").split("\0")
    for meta, path in zip(fields[::2], fields[1::2]):
        _, mode, _, _, status = meta.split()
        yield mode, status, path


def candidate(run):
    prs = run["pull_requests"]
    if len(prs) != 1 or run["path"] != ".github/workflows/check-pull-request.yml":
        return None
    pr = prs[0]
    base = git("rev-parse", "HEAD").strip()
    head = run["head_sha"]
    if (pr["base"]["ref"] != "main" or pr["base"]["sha"] != base
            or pr["head"]["sha"] != head or pr["head"]["repo"]["id"] != 1504125334):
        return None

    # Do not accept skipped checks or an older run without the rebuild check.
    jobs = json.loads(check_output([
        "gh", "api", f"repos/aigameshq/awesome-astra-games/actions/runs/{run['id']}"
        f"/attempts/{run['run_attempt']}/jobs",
    ]))["jobs"]
    if not any(job["name"] == "verify" and job["head_sha"] == head and job["conclusion"] == "success"
               and any(step["name"] == "Check generated catalogue files" and step["conclusion"] == "success"
                       for step in job["steps"]) for job in jobs):
        return None

    number = int(pr["number"])
    git("fetch", "--no-tags", "--depth=2", "origin", f"refs/pull/{number}/merge")
    if git("show", "-s", "--format=%P", "FETCH_HEAD").split() != [base, head]:
        return None
    before = json.loads(git("show", "HEAD:data/games.json"))
    after = json.loads(git("show", "FETCH_HEAD:data/games.json"))
    return number if catalogue_only(changes(), before, after) else None


if __name__ == "__main__":
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    number = candidate(event["workflow_run"])
    if number:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print(f"number={number}", file=output)
    else:
        print("No eligible catalogue change at the checked revisions. Leaving the PR for manual review.")
