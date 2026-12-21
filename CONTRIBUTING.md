# Contributing to Awesome Astra Games

Start with **Issues → New issue** for game suggestions and corrections.

| Issue form | What to include |
| --- | --- |
| Add a game | Share the title, a playable browser link and a creator post or YC Astra Games listing. Choose **Version unverified** if the source omits the version. Mention any sign-in or device requirements. |
| Report a problem | Link the affected page and describe the issue. For a correction, include a public source. For a display problem, include the theme, browser and device. |
| Image credit or removal | Specify the game, affected images and requested change. The gallery’s **Image credits & removal** link lists the card and Cinema files. |

Issues and pull requests are public. Use [Contact](README.md#contact) for email submissions and private requests. Keep personal details, correspondence and permission records out of public threads.

You can suggest a game without uploading images. Only include artwork cleared for website display, public redistribution and any edits you made. See the [artwork guide](ARTWORK.md) and [third-party notices](THIRD-PARTY-NOTICES.md).

## Making a change

- Correct titles, creators and play links in [data/games.json](data/games.json). Keep the existing `slug` so links and favorites continue to work.
- Check [data/claims.json](data/claims.json) for descriptions, access notes and model evidence tied to a source or play URL. Document controls in [data/play-info.json](data/play-info.json).
- For site changes, edit the [generator](scripts/build.mjs) or its templates. The build overwrites the README, HTML and [public feed](docs/games.json), so avoid editing these files by hand.

The build uses a saved [activity snapshot](data/engagement.json). You can leave it unchanged for a listing or site fix.

## Checking a pull request

With Node.js 24 and npm, run the offline build and tests from the repository root. No npm dependencies are required.

```sh
export GITHUB_REPOSITORY=aigameshq/awesome-astra-games
npm run build
npm test
```

For a visual check, run `npm run preview` with Python 3 and open [the local gallery](http://127.0.0.1:5176/). See [local checks](CURATION.md#local-checks) for browser and collector tests.

Review the diff for unrelated changes. In your pull request, explain what changed, link any relevant issue or source, and mention what you tested. The [pull request checks](.github/workflows/check-pull-request.yml) build the gallery from the saved snapshot and run the site and collector tests with read-only repository access.

Commit the generated README and site files with any catalogue edits. CI checks that a fresh build reproduces them. External contributions always go through human review.

The [catalogue workflow](.github/workflows/merge-catalogue.yml) can merge a trusted maintainer’s in-repository PR to `main` after checks pass. It covers new listings, text corrections, WebP artwork and their generated pages. Changes to code, tests, ranking inputs or configuration need manual review. To pause an update, keep it in draft or apply the `hold` label before checks finish. After a pause or a change to `main`, update the branch and rerun the checks.
