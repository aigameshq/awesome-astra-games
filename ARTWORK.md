# Gallery artwork

Images are outside the project’s code and catalogue licenses. See [third-party notices](THIRD-PARTY-NOTICES.md#games-and-artwork) for reuse, attribution and requests to correct or remove an image.

## Game images

Listings marked `textOnly` in [play-info.json](data/play-info.json) use a genre icon. They have no `image` field in the catalogue or the public feed. Keep their screenshots, alternate previews and panoramas out of the repository. Cinema skips these games in its rotation. Shared links use the site cover.

Cards and detail views share the same preview. The default image is the screenshot listed in [the catalogue](data/games.json), stored under [docs/shots](docs/shots). Some games have an alternative image under [docs/previews](docs/previews). The detail view identifies game screens, promotional art, video stills and gameplay screenshots.

To use an alternative image, save it as `docs/previews/<slug>.webp`. Set `useReference` to `true` in [play-info.json](data/play-info.json) and record its `kind` and public `source` under the same slug in [cinema-art.json](data/cinema-art.json). The supported kinds are `game`, `promo`, `preview` and `gameplay`. Include a direct asset link or the video frame position when available. Remove the superseded `image` field and its unused file from `docs/shots/`. The public [feed](docs/games.json) uses the current card image for both types of preview.

Choose **Image credits & removal** in any preview to see the game creator where known, the listing, the image sources we have and how the panorama was made. Each game has a stable link at `licenses.html#art-<slug>`. A creator post or directory listing may identify the game even when the source of a particular capture is unknown. The [supplemental sources](data/cinema-art.json) include game pages, creator submissions to YC Astra Games and the [Gogh Strike screenshot](https://github.com/petergpt/gogh-strike#readme).

Before contributing artwork, check that the applicable terms cover website display, public repository distribution and any proposed editing or AI processing. Keep rights notices, credits, source links, signatures and watermarks intact. Check the phone and desktop crops. If a layout would obscure a notice, use an uncropped composition or choose a different permitted image.

## Cinema panoramas

Cinema uses AI to extend screenshots, promotional images and video frames into wide illustrations. The scenery and fine details can differ from gameplay. Cards and detail views retain the original images.

For most games, the source is the catalogue screenshot or the alternative preview. [Mandato](https://mandato.g4oscloud.com/?jornada=b) uses its promotional image for the panorama and its catalogue screenshot on the card.

Save each 3:1 WebP under [docs/panoramas](docs/panoramas) as `<slug>.webp`. Leave space for text on the left and check the tighter phone crop. Run `npm run build` to refresh the image URL. If the panorama is unavailable, Cinema falls back to the preview or genre icon.

## Site illustrations and credits

The [README banner](.github/previews/cinema-banner.jpg) matches the repository’s social preview. Its racing car, mech and aircraft are AI-generated concept art. The artwork is separate from the gallery’s theme assets.

The Pixel [desktop](docs/horizon.webp) and [mobile](docs/horizon-mobile.webp) banners and the [Cloud cover](docs/styles/cloud.webp) are AI-generated illustrations for this directory. Press uses catalogue screenshots. The theme picker uses 384 × 216 WebP screenshots of the four layouts. The README uses [1280 × 720 screenshots](.github/previews) in the same order.

The bundled fonts include their SIL Open Font Licenses for [Anton](docs/styles/press/anton-OFL.txt), [Barlow Condensed](docs/fonts/barlow-condensed-OFL.txt), [Fredoka](docs/fonts/fredoka-OFL.txt), [Inter](docs/fonts/inter-OFL.txt), [Jersey 10](docs/fonts/jersey-10-OFL.txt) and [Space Grotesk](docs/fonts/space-grotesk-OFL.txt).

The [GitHub mark](docs/icons/mark-github.svg) comes from [GitHub Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg). See the [MIT license](docs/icons/octicons-LICENSE.txt).
