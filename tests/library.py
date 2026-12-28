"""Run against npm run preview with Python Playwright and installed browsers.

    python3 tests/library.py chrome webkit
"""
from pathlib import Path
import json
import sys

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:5176/"
CATALOGUE = json.loads(Path("data/games.json").read_text())
METRICS = json.loads(Path("data/engagement.json").read_text())
PLAY_INFO = json.loads(Path("data/play-info.json").read_text())
ILLUSTRATED = [g for g in CATALOGUE if not PLAY_INFO.get(g["slug"], {}).get("textOnly")]
VISIBLE = "#catalog .game:visible"


def check_discovery(page):
    def visible_slugs():
        return page.locator(VISIBLE).evaluate_all("cards => cards.map(c => c.dataset.slug)")

    first = visible_slugs()
    genres = page.locator(VISIBLE).evaluate_all("cards => cards.map(c => c.dataset.genre)")
    assert len(first) == len(set(first)) == 24 and len(set(genres)) == 12
    assert all(genres.count(genre) == 2 for genre in genres)
    page.reload()
    assert visible_slugs() == first
    page.click('[data-genre="Action"].chip')
    page.fill("#q", "Rooftop")
    expect(page.locator(VISIBLE + " h3").first).to_contain_text("Rooftop")
    page.wait_for_function("""() => {
        const top = document.querySelector('#games').getBoundingClientRect().top;
        return Math.abs(top - document.querySelector('header').offsetHeight) < 2;
    }""")
    page.select_option("#sort", "az")
    assert page.locator(VISIBLE + " h3").evaluate_all("""headings => {
        const byTitle = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
        return headings.every((h, i) => !i || byTitle.compare(headings[i-1].textContent, h.textContent) <= 0);
    }""")
    page.goto(BASE)
    assert visible_slugs() == first
    page.select_option("#sort", "popular")
    positions = page.locator(VISIBLE).evaluate_all("cards => cards.map(c => Number(c.dataset.popularity))")
    assert positions == list(range(24))
    page.select_option("#sort", "random")
    mixed = visible_slugs()
    assert mixed != first
    page.click("#saved")
    page.go_back()
    assert visible_slugs() == mixed
    page.select_option("#sort", "featured")
    assert visible_slugs() == first
    for network in ("x", "yc", None):
        game = next(g for g in CATALOGUE if (
            ("x" if g["source"].startswith("https://x.com/") else "yc")
            if g["source"] in METRICS else None) == network)
        page.locator(f'#catalog [data-slug="{game["slug"]}"] .launch').evaluate("link => link.click()")
        expect(page.locator("#preview-credits")).to_have_attribute("href", BASE + f'licenses.html#art-{game["slug"]}')
        stats = page.locator("#preview-engagement")
        if network:
            row = METRICS[game["source"]]
            expect(stats).to_contain_text("X post" if network == "x" else "YC listing")
            expect(stats).to_contain_text(f'{row["likes"]:,} like')
            expect(stats).to_contain_text(row["retrievedAt"][:10])
            if "views" in row:
                expect(stats).to_contain_text(f'{row["views"]:,} view')
        else:
            expect(stats).to_be_hidden()
        page.keyboard.press("Escape")
        page.wait_for_function("!history.state?.preview")
    page.evaluate("scrollTo(0,0)")
    print("  Genre balance, stable order, sorting and attributed stats passed")


def check_cinema_slideshow(browser):
    page = browser.new_page(viewport={"width": 1366, "height": 844}, reduced_motion="no-preference")
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    page.add_init_script("localStorage.setItem('astra:star-invite', 'never')")
    page.clock.install(time="2026-12-21T12:00:00Z")
    page.clock.pause_at("2026-12-21T12:00:01Z")
    page.goto(BASE + "cinema.html")
    slides = page.locator(".showcase .panels")
    current = page.locator("#current")

    expect(slides.locator(".feature")).to_have_count(6)

    def after(ms, number):
        page.clock.fast_forward(ms)
        assert current.text_content() == f"{number:02}", (ms, number, current.text_content())

    expect(slides).to_have_attribute("aria-live", "off")
    after(4999, 1)
    after(1, 2)
    page.mouse.move(450, 250)
    after(12000, 2)
    page.mouse.move(5, 5)
    after(4999, 2)
    after(1, 3)
    page.click('[data-step="1"]')
    after(6000, 4)
    page.mouse.move(5, 5)
    after(5000, 5)
    after(5000, 6)
    after(5000, 1)

    page.click("[data-autoplay]")
    page.mouse.move(5, 5)
    after(10000, 1)
    page.click("[data-autoplay]")
    page.mouse.move(5, 5)
    after(5000, 2)

    page.click(".feature:visible .shuffle")
    page.mouse.move(5, 5)
    pick = page.locator("#genre-pick")

    def selected():
        return pick.get_attribute("data-slug")

    shuffled = selected()
    after(10000, 2)
    assert selected() == shuffled
    page.click('[data-step="1"]')
    action = page.locator('.chip[data-genre="Action"]')
    action.click()
    action.focus()
    page.mouse.move(5, 5)
    live = pick.locator("[aria-live]")
    expect(live).to_have_attribute("aria-live", "off")
    first = selected()
    after(4999, 3)
    assert selected() == first
    after(1, 3)
    second = selected()
    assert second != first
    expect(action).to_be_focused()
    page.mouse.move(850, 260)
    after(12000, 3)
    assert selected() == second
    page.mouse.move(5, 5)
    after(4999, 3)
    assert selected() == second
    after(1, 3)
    third = selected()
    page.click("#next-pick")
    fourth = selected()
    after(10000, 3)
    assert selected() == fourth
    page.mouse.move(5, 5)
    after(5000, 3)
    fifth = selected()
    draws = [first, second, third, fourth, fifth]
    assert len(set(draws)) == 5
    assert set(draws) <= {g["slug"] for g in CATALOGUE if g["genre"] == "Action"}

    page.click("#genre-pick [data-autoplay]")
    page.mouse.move(5, 5)
    after(10000, 3)
    assert selected() == fifth
    page.click("#genre-pick [data-autoplay]")
    page.mouse.move(5, 5)
    after(3500, 3)

    # Switching genres starts a new five-second interval, even when the
    # previous game would have advanced sooner.
    page.click('.chip[data-genre="Racing & Driving"]')
    page.mouse.move(5, 5)
    expect(live).to_have_attribute("aria-live", "off")
    initial = selected()
    after(4999, 3)
    assert selected() == initial
    after(1, 3)
    assert selected() != initial
    expect(pick.locator(".pick-genre")).to_have_text("Racing & Driving")

    page.select_option("#model", "GPT-6 Astra")
    expect(page.locator("#count")).to_have_text("1")
    expect(pick.locator("[data-autoplay]")).to_have_count(0)
    expect(page.locator("#next-pick")).to_be_disabled()
    after(10000, 3)
    assert selected() == "voidrunner"
    page.select_option("#model", "")
    page.click('.chip[data-genre=""]')
    page.mouse.move(5, 5)
    expect(slides).to_have_attribute("aria-live", "off")
    after(5000, 4)

    # A direct visit to another theme starts Cinema inside a template.
    page.goto(BASE + "cloud.html")
    page.click("#theme-toggle")
    page.click('[data-theme-choice="cinema"]')
    page.mouse.move(5, 5)
    expect(slides).to_have_attribute("aria-live", "off")
    after(5000, 2)
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("[data-autoplay]")).to_have_accessible_name("Start slideshow")
    after(10000, 2)
    page.close()
    print("  Cinema featured and genre slideshows, hover, controls, Shuffle, filters and theme changes passed")


def check_star_invite(browser):
    hour = 60 * 60 * 1000

    def stays_hidden():
        # Give both the welcome and interaction timers a chance to fire.
        page.clock.fast_forward(2500)
        expect(prompt).to_be_hidden()

    def check_invite_and_close():
        expect(page.locator("header .wordmark")).to_have_text("Awesome Astra Games")
        expect(page.locator("header .wordmark > span")).to_be_visible()
        expect(page.locator("#invite-title")).to_have_text("Welcome to Awesome Astra Games")
        expect(prompt).to_be_in_viewport(ratio=1)
        layout = """() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const card = rect('#star-invite');
            return {theme: document.documentElement.dataset.theme, scrollY,
                    width: document.documentElement.clientWidth, left: card.left, right: card.right,
                    top: card.top, nav: rect('header .bar').bottom,
                    header: rect('header').bottom, main: rect('main').top};
        }"""
        expect(prompt).to_have_css("position", "fixed")
        assert prompt.evaluate("el => el.getAnimations().length") == 0  # reduced motion
        opened = page.evaluate(layout)
        assert opened["scrollY"] == 0, opened
        assert opened["left"] > 0 and 0 < opened["width"] - opened["right"] <= 30, opened
        assert opened["top"] > opened["header"], opened
        assert abs(opened["header"] - opened["nav"]) <= 2, opened
        assert abs(opened["main"] - opened["header"]) <= 2, opened
        assert prompt.evaluate("""card => {
            const r = card.getBoundingClientRect();
            return [...document.querySelectorAll('.spotlight-actions, .deck, .toolbar, .library .rail')].every(el => {
                const box = el.getBoundingClientRect();
                return box.right <= r.left || box.top >= r.bottom || box.bottom <= r.top;
            });
        }"""), opened

        page.click("#invite-close")
        expect(prompt).to_be_hidden()
        closed = page.evaluate(layout)
        for key in ("scrollY", "header", "main"):
            assert closed[key] == opened[key], (opened, closed)

    # Isolated visitors, with all external destinations replaced by a local response.
    for path in ("favorites", "play"):
        context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE)
                      else route.fulfill(body="Mock destination", content_type="text/html"))
        page = context.new_page()
        page.clock.install()
        page.goto(BASE)
        prompt = page.locator("#star-invite")
        cards = page.locator(VISIBLE)
        check_invite_and_close()
        page.reload()
        stays_hidden()

        # A day later a qualifying action can prompt again, arrival alone cannot.
        page.clock.fast_forward(25 * hour)
        page.reload()
        stays_hidden()
        if path == "favorites":
            cards.nth(0).locator(".save").click()
            expect(page.locator("#saved-count")).to_have_text("1")
            stays_hidden()
            cards.nth(1).locator(".launch").click()
            page.click("#preview-save")
            expect(page.locator("#saved-count")).to_have_text("2")
            stays_hidden()
            page.keyboard.press("Escape")
            expect(prompt).to_be_in_viewport(ratio=1)
            expect(page.locator("#invite-title")).to_have_text("Enjoying Awesome Astra Games?")
            expect(cards.nth(1).locator(".launch")).to_be_focused()
            page.keyboard.press("Escape")
            expect(prompt).to_be_hidden()
            page.reload()
            cards.nth(2).locator(".save").click()
            expect(page.locator("#saved-count")).to_have_text("3")
            stays_hidden()

            # A longer break allows another welcome, up to three invitations in total.
            page.clock.fast_forward(73 * hour)
            page.goto(BASE + "cloud.html")
            expect(prompt).to_be_in_viewport(ratio=1)
            page.click("#invite-close")
            expect(prompt).to_be_hidden()
            page.clock.fast_forward(73 * hour)
            page.reload()
            stays_hidden()
        else:
            for index in (0, 0, 1, 2):
                cards.nth(index).locator(".launch").click()
                with context.expect_page() as new_tab:
                    page.click("#preview-play")
                new_tab.value.close()
                page.bring_to_front()
                page.keyboard.press("Escape")
                page.wait_for_function("!history.state?.preview")
                if index == 1:
                    stays_hidden()
            expect(prompt).to_be_in_viewport(ratio=1)
            page.click("#invite-never")
            expect(prompt).to_be_hidden()
            assert page.evaluate("localStorage.getItem('astra:star-invite')") == "never"
            page.clock.fast_forward(73 * hour)
            page.reload()
            stays_hidden()
        context.close()
    # The floating card must leave the header and cover in place in every theme.
    for theme, width, height in (("press", 390, 844), ("pixel", 375, 667), ("cloud", 320, 568)):
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
        page.goto(BASE + theme + ".html")
        prompt = page.locator("#star-invite")
        check_invite_and_close()
        page.close()

    # Sample both animations in the browser, independent of the display refresh rate.
    page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="no-preference")
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    page.goto(BASE)
    prompt = page.locator("#star-invite")
    sample_slide = """(card, closing) => {
        if (closing) card.querySelector('#invite-close').click();
        const [slide] = card.getAnimations();
        slide.pause();
        const duration = slide.effect.getTiming().duration;
        const frames = [0, .5, .999].map(progress => {
            slide.currentTime = duration * progress;
            const {left, top} = card.getBoundingClientRect();
            return [left, top];
        });
        slide.finish();
        return frames;
    }"""
    page.wait_for_function("document.querySelector('#star-invite').getAnimations().length > 0", timeout=5000)
    start, middle, end = prompt.evaluate(sample_slide, False)
    assert start[0] >= 1366 and start[0] > middle[0] > end[0], (start, middle, end)
    assert start[1] == middle[1] == end[1]
    expect(prompt).to_be_in_viewport(ratio=1)
    page.click("#theme-toggle")
    page.click('[data-theme-choice="pixel"]')
    expect(page.locator("body > #star-invite")).to_be_visible()
    page.click("#explore")
    gap = "() => document.querySelector('#games').getBoundingClientRect().top - document.querySelector('header').offsetHeight"
    assert abs(page.evaluate(gap)) < 2
    scroll_y = page.evaluate("scrollY")
    start, middle, end = prompt.evaluate(sample_slide, True)
    assert start[0] < middle[0] < end[0] and end[0] >= 1366, (start, middle, end)
    assert start[1] == middle[1] == end[1]
    expect(prompt).to_be_hidden()
    assert page.evaluate("scrollY") == scroll_y
    assert abs(page.evaluate(gap)) < 2
    page.close()
    print("  GitHub slide-in/out, cooldown, deferred reminders, invitation limit and opt-out passed")


def check_wordmark(page):
    original = page.viewport_size
    mark = page.locator("header .brand-mark")
    expect(mark).to_be_visible()
    mark.evaluate("img => img.decode()")
    assert mark.evaluate("img => img.src === document.querySelector('link[rel=icon]').href")
    for width in (760, 761, 1024, 1366, original["width"]):
        page.set_viewport_size({"width": width, "height": original["height"]})
        page.wait_for_function(f"innerWidth === {width}")
        page.evaluate("document.fonts.ready")
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        expect(mark).to_be_in_viewport(ratio=1)
        layout = page.evaluate("""() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const first = rect('.wordmark > span'), last = rect('.wordmark b');
            const search = rect('.search'), explore = rect('#explore');
            const next = search.top < explore.bottom ? Math.min(search.left, explore.left) : explore.left;
            return {theme: document.documentElement.dataset.theme, width: innerWidth,
                    lineOffset: last.top - first.top, gap: next - rect('.wordmark').right,
                    inputWidth: rect('#q').width};
        }""")
        if width <= 760:
            assert layout["lineOffset"] > 6, layout
        else:
            assert abs(layout["lineOffset"]) < 1, layout
        assert layout["gap"] > 0 and layout["inputWidth"] >= 64, layout


def exercise(browser):
    # Keep the invitation out of unrelated navigation and discovery tests.
    context = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce",
                                  storage_state={"cookies": [], "origins": [{
                                      "origin": BASE.rstrip("/"),
                                      "localStorage": [{"name": "astra:star-invite", "value": "never"}],
                                  }]})
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    errors = []
    context.on("page", lambda page: page.on("pageerror", lambda err: errors.append(str(err))))
    context.set_default_timeout(5000)
    page = context.new_page()
    find = page.locator

    # Element.click() scrolls even a visible sticky header before clicking.
    def visit_favorites():
        box = find("#saved").bounding_box()
        page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        expect(find("#section-title")).to_have_text("My Favorites")

    page.goto(BASE)
    page.evaluate("document.fonts.ready")
    star = find("header .repo-star")
    expect(star).to_be_visible()
    if star.get_attribute("href"):
        expect(find("footer .repo-link")).to_have_attribute("href", star.get_attribute("href"))
    else:
        star.click()
        expect(find("#star-tip")).to_contain_text("Local preview")
        expect(find("#star-tip")).to_be_visible()
        page.keyboard.press("Escape")
        expect(find("#star-tip")).to_be_hidden()
        expect(star).to_have_attribute("aria-expanded", "false")
    check_discovery(page)
    expect(find("html")).to_have_attribute("data-theme", "cinema")
    expect(find("#catalog .shot img")).to_have_count(len(ILLUSTRATED))
    expect(find("#catalog .shot .cover")).to_have_count(len(CATALOGUE) - len(ILLUSTRATED))
    expect(find(".feature")).to_have_count(6)

    # Hit the description through the card's preview link, leaving nested actions independent.
    card = find(VISIBLE).first
    for view in ("grid", "list"):
        page.click(f'[data-view="{view}"]')
        card.evaluate("game => game.scrollIntoView({block: 'center'})")
        card.locator(".meta a").click(trial=True)
        if card.locator(".credit a").count():
            card.locator(".credit a").click(trial=True)
        card.locator(".save").click(trial=True)
        box = card.locator(".desc").bounding_box()
        page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        expect(find("#game-preview")).to_be_visible()
        expect(find("#preview-save")).to_have_attribute("data-bookmark", card.get_attribute("data-slug"))
        page.keyboard.press("Escape")
        page.wait_for_function("!history.state?.preview")
    page.click('[data-view="grid"]')
    page.evaluate("scrollTo(0,0)")

    page.click(".feature-preview:visible")
    expect(find("#preview-title")).to_contain_text("Strada")
    expect(find("#preview-credits")).to_have_attribute("href", BASE + "licenses.html#art-strada-passo-sera")
    page.keyboard.press("Escape")
    page.wait_for_function("!history.state?.preview")
    page.click("#explore")
    page.keyboard.press("/")
    page.keyboard.type("Strada")
    page.keyboard.press("Enter")
    expect(find(VISIBLE + " .launch")).to_be_focused()
    page.go_back()
    expect(find("#explore")).to_be_focused()

    # A complete shuffle includes the current game and reaches beyond page one.
    slugs = page.evaluate("""n => {
      const sequence = [document.querySelector('.feature:not([hidden]) [data-bookmark]').dataset.bookmark];
      document.querySelector('.feature:not([hidden]) .shuffle').click();
      for (let i=1; i<n; i++) {
        sequence.push(document.querySelector('#genre-pick').dataset.slug);
        if (i+1<n) document.querySelector('#next-pick').click();
      }
      return sequence;
    }""", len(ILLUSTRATED))
    assert set(slugs) == {game["slug"] for game in ILLUSTRATED}
    page.click('[data-step="1"]')
    expect(find("#current")).to_have_text("02")
    page.select_option("#model", "GPT-6 Astra")
    page.click("#surprise")
    previous = find("#preview-save").get_attribute("data-bookmark")
    button = find("#reroll").bounding_box()
    page.click("#reroll")
    expect(find("#preview-save")).not_to_have_attribute("data-bookmark", previous)
    assert button == find("#reroll").bounding_box()
    picked = find("#genre-pick").get_attribute("data-slug")
    rerolled = find("#preview-save").get_attribute("data-bookmark")
    expect(find("#preview-credits")).to_have_attribute("href", BASE + f"licenses.html#art-{rerolled}")
    for shown in [picked, previous, rerolled]:
        assert find(f'#catalog [data-slug="{shown}"]').get_attribute("data-model") == "GPT-6 Astra"
    page.go_back()
    expect(find("#game-preview")).to_be_hidden()
    expect(find("#model")).to_have_value("GPT-6 Astra")
    page.select_option("#model", "")
    print("  Preview and scoped discovery passed")

    other = context.new_page()
    other.goto(BASE)
    page.fill("#q", "Strada")
    page.click(VISIBLE + " .save")
    expect(other.locator('[data-slug="strada-passo-sera"] .save')).to_have_attribute("aria-pressed", "true")
    other.fill("#q", "REVERB")
    other.click(VISIBLE + " .save")
    expect(find("#saved-count")).to_have_text("2")
    visit_favorites()
    page.reload()
    expect(find(VISIBLE)).to_have_count(2)
    other.click(VISIBLE + " .save")
    expect(find(VISIBLE)).to_have_count(1)
    expect(find("#genre-pick")).to_have_attribute("data-slug", "strada-passo-sera")
    expect(find("#next-pick")).to_be_disabled()
    other.close()
    print("  Cross-tab add, reload and removal passed")

    page.click("#explore")
    page.click("#more")
    middle = find(VISIBLE).nth(26)
    middle.evaluate("game => game.scrollIntoView({block:'start'})")
    top = middle.bounding_box()["y"]
    visit_favorites()
    page.go_back()
    expect(find(VISIBLE)).to_have_count(48)
    assert abs(middle.bounding_box()["y"] - top) < 2
    page.click('[data-genre=Action].chip')
    page.click('[data-view=list]')
    page.select_option("#sort", "az")
    page.keyboard.press("/")
    page.keyboard.type("Rooftop")
    page.keyboard.press("Enter")
    link = find(VISIBLE + " .launch").first
    expect(link).to_be_focused()
    page.keyboard.press("Enter")
    expect(find("#game-preview")).to_be_visible()
    page.go_back()
    expect(find("#game-preview")).to_be_hidden()
    expect(link).to_be_focused()
    expect(link).to_be_in_viewport()
    page.go_forward()
    expect(find("#game-preview")).to_be_visible()
    page.keyboard.press("Escape")
    page.wait_for_function("!history.state?.preview")
    expect(link).to_be_focused()
    slugs = find(VISIBLE).evaluate_all("cards => cards.map(c => c.dataset.slug)")
    public = json.loads(Path("docs/games.json").read_text())
    expected = {g["slug"] for g in public if g["genre"] == "Action"
                and any("rooftop" in g[k].lower() for k in ("slug", "title", "description", "maker"))}
    assert set(slugs) == expected and "rooftop-rush" in expected
    visit_favorites()
    page.go_back()
    expect(find("#q")).to_have_value("Rooftop")
    expect(find("#catalog.list")).to_be_visible()
    assert slugs == find(VISIBLE).evaluate_all("cards => cards.map(c => c.dataset.slug)")
    print("  History, pagination, keyboard and list view passed")

    page.set_viewport_size({"width": 1024, "height": 768})
    page.click("#expand-genres")
    page.locator(".genre-options button").filter(has_text="Strategy").click()
    expect(find('.chip[data-genre="Strategy"]')).to_be_visible()
    expect(find('.chip[data-genre="Strategy"]')).to_be_focused()
    expect(find(".chip[aria-pressed=true]")).to_contain_text("Strategy")
    page.go_back()
    expect(find(".chip[aria-pressed=true]")).to_contain_text("Action")
    page.set_viewport_size({"width": 320, "height": 568})
    page.fill("#q", "Whisker Bay")
    expect(find(".showcase")).to_be_hidden()
    expect(find("#genre-pick")).to_be_hidden()
    expect(find("#surprise")).to_be_disabled()
    page.click("#search-all")
    expect(find("#q")).to_have_value("Whisker Bay")
    expect(find(VISIBLE)).to_have_count(1)
    page.click(".feedback .reset")
    for name in ("Action", "Racing", "Strategy"):
        page.click("#browse-genres")
        page.locator(".genre-options button").filter(has_text=name).click()
        expect(find(".chip[aria-pressed=true]")).to_contain_text(name)
        expect(find(".rail")).to_be_in_viewport(ratio=0.95)
    page.click("#show-pick")
    expect(find(".pick-play")).to_be_in_viewport()
    print("  Mobile genre switching, empty search and recovery passed")

    for theme in ("cloud", "press", "pixel", "cinema"):
        page.click("#theme-toggle")
        page.click(f'[data-theme-choice="{theme}"]')
        expect(find("html")).to_have_attribute("data-theme", theme)
        expect(star).to_be_in_viewport(ratio=1)
        about = find('nav a[href="#about"]').bounding_box()
        assert star.bounding_box()["x"] >= about["x"] + about["width"]
        expect(find(".chip[aria-pressed=true]")).to_contain_text("Strategy")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.click(".pick-art")
        expect(find("#preview-genre")).to_have_text("Strategy")
        page.keyboard.press("Escape")
        page.wait_for_function("!history.state?.preview")
        check_wordmark(page)
    assert not errors, errors
    context.close()
    print("  Theme switching, responsive wordmarks and genre previews passed")


def check_public_routes(browser):
    """Check resolved URLs and post-load behavior as well as the generated markup."""
    context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    # The real /play/ page runs. The external destination is always simulated.
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE)
                  else route.fulfill(body="Mock destination", content_type="text/html"))
    context.add_init_script("localStorage.setItem('astra:star-invite','never')")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    root = page.locator("html")
    page.goto(BASE)
    for slide in page.locator(".showcase .feature").all():
        slug = slide.locator("[data-preview]").get_attribute("data-preview")
        name = slide.get_attribute("aria-label")
        assert slide.locator(".feature-play").evaluate("a => a.href") == BASE + f"play/{slug}/"
        assert slide.locator(".key-art").get_attribute("alt").startswith(name + " – ")
    page.locator('.chip[data-anchor="action"]').evaluate("chip => chip.click()")
    expect(page).to_have_url(BASE + "genre/action/")
    genre_requests = []
    page.on("request", lambda request: genre_requests.append(request.url))
    page.reload()
    expect(page.locator("#genre-pick")).to_be_visible()
    expect(page.locator(".chip[aria-pressed=true]")).to_have_attribute("data-genre", "Action")
    action_count = sum(game["genre"] == "Action" for game in CATALOGUE)
    expect(page.locator("#catalog .game")).to_have_count(action_count)
    assert not any(url.rstrip("/") == BASE.rstrip("/") or url.startswith(BASE + "index.html") for url in genre_requests)
    expect(page.locator("#theme-toggle")).to_be_visible()
    assert page.locator(".genre-links a").first.evaluate("a => a.href") == BASE + "genre/action/"
    assert page.locator(".pick-play").evaluate("a => a.href") == BASE + "play/" + page.locator("#genre-pick").get_attribute("data-slug") + "/"
    page.locator('.chip[data-genre="Racing & Driving"]').click()
    expect(page).to_have_url(BASE + "genre/racing-and-driving/")
    expect(page.locator("#catalog .game")).to_have_count(len(CATALOGUE))
    expect(page.locator('.chip[aria-pressed=true]')).to_have_attribute("data-genre", "Racing & Driving")
    page.go_back()
    expect(page).to_have_url(BASE + "genre/action/")
    expect(page.locator('.chip[aria-pressed=true]')).to_have_attribute("data-genre", "Action")
    page.locator('.chip[data-genre=""]').click()
    expect(page.locator("#catalog .game")).to_have_count(len(CATALOGUE))
    expect(page.locator(".showcase")).to_be_visible()
    page.goto(BASE + "genre/action/")
    page.fill("#q", "Whisker Bay")
    expect(page.locator("#search-all")).to_be_visible()
    expect(page.locator("#search-all")).to_contain_text("Whisker Bay")
    page.click("#search-all")
    expect(page.locator(VISIBLE)).to_have_count(1)
    expect(page.locator(VISIBLE + " h3")).to_have_text("Whisker Bay")
    page.goto(BASE + "genre/action/")
    page.click("#saved")
    expect(page.locator("#catalog .game")).to_have_count(len(CATALOGUE))
    expect(page.locator("#section-title")).to_have_text("My Favorites")
    page.goto(BASE + "genre/action/")
    page.locator('.chip[data-genre=""]').click()
    expect(page.locator("#catalog .game")).to_have_count(len(CATALOGUE))
    for theme in ("cloud", "press", "pixel", "cinema"):
        page.click("#theme-toggle")
        page.click(f'[data-theme-choice="{theme}"]')
        expect(root).to_have_attribute("data-theme", theme)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator(VISIBLE).first.locator(".launch").click()
        expect(page.locator("#game-preview")).to_be_visible()
        page.keyboard.press("Escape")
        page.wait_for_function("!history.state?.preview")
    page.goto(BASE + "genre/action/")
    page.locator(".skip").evaluate("a => a.click()")
    expect(page.locator("#games")).to_be_focused()
    expect(page).to_have_url(BASE + "genre/action/")
    card = page.locator(VISIBLE).first
    slug = card.get_attribute("data-slug")
    card.locator(".launch").click()
    expect(page).to_have_url(BASE + f"game/{slug}/")
    for selector, target in [("#preview-page", f"game/{slug}/"), ("#preview-play", f"play/{slug}/"),
                             ("#preview-credits", "licenses.html#art-" + slug)]:
        assert page.locator(selector).evaluate("a => a.href") == BASE + target
    page.click("#preview-page")
    expect(page.locator(".detail-panel")).to_be_visible()
    page.click(".detail-panel [data-bookmark]")
    expect(page.locator(".detail-panel [data-bookmark]")).to_have_attribute("aria-pressed", "true")
    for theme in ("pixel", "press", "cloud", "cinema"):
        page.click("#theme-toggle")
        page.click(f'[data-theme-choice="{theme}"]')
        expect(root).to_have_attribute("data-theme", theme)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click(".favorites")
    expect(page.locator(VISIBLE)).to_have_count(1)
    expect(page.locator(VISIBLE)).to_have_attribute("data-slug", slug)
    for theme in ("cinema", "pixel", "press", "cloud"):
        page.goto(BASE + theme + ".html")
        page.get_by_role("link", name="Contact", exact=True).click()
        expect(page).to_have_url(BASE + "contact/?theme=" + theme)
        expect(root).to_have_attribute("data-theme", theme)
        addresses = page.locator('main a[href^="mailto:"]')
        expect(addresses).to_have_count(4)
        for address in addresses.all():
            expect(address).to_be_visible()
            assert address.get_attribute("href") == "mailto:" + address.inner_text()
    for target in ("genre/racing-and-driving/", "game/strada-passo-sera/", "game/still/", "contact/", "404.html"):
        page.goto(BASE + target)
        page.evaluate("document.fonts.ready")
        for width in (320, 375, 390, 768, 1366):
            page.set_viewport_size({"width": width, "height": 850})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (target, width)
    page.goto(BASE + "game/oboro-town/")
    assert page.evaluate("""async () => {
        const img = document.querySelector('.card-shot img');
        await img.decode();
        const size = key => Number(document.querySelector('meta[property="og:image:' + key + '"]').content);
        return img.naturalWidth === size('width') && img.naturalHeight === size('height');
    }""")
    page.goto(BASE + "play/strada-passo-sera/", wait_until="commit")
    page.wait_for_url(lambda url: not url.startswith(BASE))
    expect(page.locator("body")).to_have_text("Mock destination")
    # WebKit reports this during genre-rail refits; it is not an application exception.
    errors = [error for error in errors if error != "ResizeObserver loop completed with undelivered notifications."]
    assert not errors, errors
    context.close()
    print("  Cinema destinations, genre reload, native links, detail themes, favorites and redirects passed")

    no_js = browser.new_page(java_script_enabled=False)
    no_js.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    no_js.goto(BASE + "genre/action/")
    expect(no_js.locator(VISIBLE)).to_have_count(sum(g["genre"] == "Action" for g in CATALOGUE))
    expect(no_js.locator(VISIBLE).first.locator('a[href*="play/"]')).to_be_visible()
    no_js.locator(VISIBLE).first.locator(".launch").click()
    expect(no_js.locator(".detail-panel .btn-play-lg")).to_be_visible()
    no_js.get_by_role("link", name="Contact", exact=True).click()
    expect(no_js.locator('main a[href^="mailto:"]')).to_have_count(4)
    no_js.close()

    fallback = browser.new_page(reduced_motion="reduce")
    fallback.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE)
                   and "/themes.js?" not in route.request.url else route.abort())
    fallback.add_init_script("""Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); }""")
    fallback.goto(BASE + "?theme=cloud")
    expect(fallback.locator("body")).to_be_visible()
    for card in fallback.locator(VISIBLE).all()[:2]:
        card.locator(".save").click()
        expect(card.locator(".save")).to_have_attribute("aria-pressed", "true")
    expect(fallback.locator("#saved-count")).to_have_text("2")
    fallback.close()
    print("  No-JS category links, blocked theme script and failed storage writes passed")


def check_genre_sort_catalog(browser):
    """Genre pages must keep the active sort after the rest of the catalogue loads."""
    context = browser.new_context(viewport={"width": 1366, "height": 844}, reduced_motion="reduce")
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    context.add_init_script("localStorage.setItem('astra:star-invite', 'never')")
    page = context.new_page()
    home = context.new_page()

    def catalog_slugs(target):
        return target.locator("#catalog .game").evaluate_all("cards => cards.map(card => card.dataset.slug)")

    def visible_slugs(target):
        return target.locator(VISIBLE).evaluate_all("cards => cards.map(card => card.dataset.slug)")

    def wait_for_catalog(target):
        expect(target.locator("#catalog .game")).to_have_count(len(CATALOGUE))

    def wait_for_history(target):
        target.wait_for_function("history.state && history.state.collection")

    def assert_sort(target, sort):
        expect(target.locator("#sort")).to_have_value(sort)

    def assert_deterministic_order(target, sort):
        cards = target.locator("#catalog .game").evaluate_all("""nodes => nodes.map(card => ({
            title: card.querySelector('h3').textContent,
            popularity: Number(card.dataset.popularity)
        }))""")
        if sort == "popular":
            ranks = [card["popularity"] for card in cards]
            assert ranks == sorted(ranks), ranks[:12]
            return
        titles = [card["title"] for card in cards]
        ordered = target.evaluate("""([titles, reverse]) => {
            const byTitle = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
            return titles.every((title, i) => !i || (reverse
                ? byTitle.compare(titles[i - 1], title) >= 0
                : byTitle.compare(titles[i - 1], title) <= 0));
        }""", [titles, sort == "za"])
        assert ordered, titles[:8]

    def home_view(sort, genre="", term="", favorites=None):
        home.goto(BASE)
        if favorites:
            home.evaluate("slugs => localStorage.setItem('astra:saved', JSON.stringify(slugs))", favorites)
            home.reload()
        home.select_option("#sort", sort)
        if genre:
            home.locator(f'.chip[data-genre="{genre}"]').click()
        if term:
            home.fill("#q", term)
        if favorites:
            home.click("#saved")
            expect(home.locator("#section-title")).to_have_text("My Favorites")
        return visible_slugs(home), catalog_slugs(home)

    def featured_catalog():
        home.goto(BASE)
        home.select_option("#sort", "featured")
        return catalog_slugs(home)

    def assert_random_mixed(loaded, original, featured):
        original_set = set(original)
        newcomers = [slug for slug in loaded if slug not in original_set]
        featured_newcomers = [slug for slug in featured if slug not in original_set]
        assert newcomers, loaded[:8]
        assert [slug for slug in loaded if slug in original_set] == original
        assert newcomers != featured_newcomers
        last_original = max(loaded.index(slug) for slug in original)
        assert any(loaded.index(slug) < last_original for slug in newcomers)
        assert loaded[:len(original)] != original

    def assert_random_refresh(target, expected):
        target.reload()
        wait_for_catalog(target)
        wait_for_history(target)
        assert_sort(target, "random")
        assert catalog_slugs(target) == expected

    action_count = sum(game["genre"] == "Action" for game in CATALOGUE)
    featured_order = featured_catalog()

    for sort in ("az", "za", "popular", "random"):
        home_visible, home_catalog = (None, None) if sort == "random" else home_view(sort)

        page.goto(BASE + "genre/action/")
        expect(page.locator("#catalog .game")).to_have_count(action_count)
        page.select_option("#sort", sort)
        assert_sort(page, sort)
        genre_order = catalog_slugs(page)
        genre_visible = visible_slugs(page)
        if sort != "random":
            assert_deterministic_order(page, sort)

        page.locator('.chip[data-genre=""]').click()
        wait_for_catalog(page)
        wait_for_history(page)
        assert_sort(page, sort)
        loaded = catalog_slugs(page)
        if sort == "random":
            assert_random_mixed(loaded, genre_order, featured_order)
            assert set(loaded) == {game["slug"] for game in CATALOGUE}
            assert_random_refresh(page, loaded)
        else:
            assert_deterministic_order(page, sort)
            assert loaded == home_catalog
            assert visible_slugs(page) == home_visible
        all_visible = visible_slugs(page)
        page.go_back()
        expect(page).to_have_url(BASE + "genre/action/")
        wait_for_history(page)
        assert_sort(page, sort)
        assert visible_slugs(page) == genre_visible
        page.go_forward()
        wait_for_catalog(page)
        wait_for_history(page)
        assert_sort(page, sort)
        assert visible_slugs(page) == all_visible
        if sort == "random":
            assert catalog_slugs(page) == loaded

        page.goto(BASE + "genre/action/")
        page.select_option("#sort", sort)
        genre_visible = visible_slugs(page)
        genre_order = catalog_slugs(page)
        page.locator('.chip[data-genre="Racing & Driving"]').click()
        wait_for_catalog(page)
        wait_for_history(page)
        expect(page.locator('.chip[aria-pressed=true]')).to_have_attribute("data-genre", "Racing & Driving")
        assert_sort(page, sort)
        loaded = catalog_slugs(page)
        racing_visible = visible_slugs(page)
        if sort == "random":
            assert_random_mixed(loaded, genre_order, featured_order)
            featured_racing = [slug for slug in featured_order
                               if next(game["genre"] for game in CATALOGUE if game["slug"] == slug) == "Racing & Driving"]
            assert racing_visible != featured_racing[:len(racing_visible)]
            page.reload()
            expect(page.locator('.chip[aria-pressed=true]')).to_have_attribute("data-genre", "Racing & Driving")
            wait_for_history(page)
            assert_sort(page, "random")
            assert visible_slugs(page) == racing_visible
        else:
            assert_deterministic_order(page, sort)
            expected_visible, expected_catalog = home_view(sort, genre="Racing & Driving")
            assert loaded == expected_catalog
            assert racing_visible == expected_visible
        page.go_back()
        expect(page).to_have_url(BASE + "genre/action/")
        wait_for_history(page)
        assert_sort(page, sort)
        assert visible_slugs(page) == genre_visible
        page.go_forward()
        wait_for_catalog(page)
        wait_for_history(page)
        assert_sort(page, sort)
        assert visible_slugs(page) == racing_visible

        page.goto(BASE + "genre/action/")
        page.select_option("#sort", sort)
        genre_order = catalog_slugs(page)
        page.fill("#q", "city")
        wait_for_catalog(page)
        wait_for_history(page)
        assert_sort(page, sort)
        loaded = catalog_slugs(page)
        search_visible = visible_slugs(page)
        assert search_visible
        if sort == "random":
            assert_random_mixed(loaded, genre_order, featured_order)
            assert search_visible == [slug for slug in loaded if slug in set(search_visible)]
            featured_search = home_view("featured", genre="Action", term="city")[0]
            assert search_visible != featured_search
            assert_random_refresh(page, loaded)
        else:
            assert_deterministic_order(page, sort)
            expected_visible, expected_catalog = home_view(sort, genre="Action", term="city")
            assert loaded == expected_catalog
            assert search_visible == expected_visible
        page.locator('.chip[data-genre=""]').click()
        wait_for_catalog(page)
        wait_for_history(page)
        assert_sort(page, sort)
        page.go_back()
        wait_for_history(page)
        expect(page.locator("#q")).to_have_value("city")
        assert_sort(page, sort)
        assert visible_slugs(page) == search_visible
        page.go_forward()
        wait_for_catalog(page)
        wait_for_history(page)
        expect(page.locator("#q")).to_have_value("city")
        assert_sort(page, sort)

        page.goto(BASE + "genre/action/")
        saved_pair = visible_slugs(page)[:2]
        for slug in saved_pair:
            page.locator(f'#catalog [data-slug="{slug}"] .save').click()
        page.select_option("#sort", sort)
        genre_order = catalog_slugs(page)
        page.click("#saved")
        wait_for_catalog(page)
        wait_for_history(page)
        expect(page.locator("#section-title")).to_have_text("My Favorites")
        assert_sort(page, sort)
        loaded = catalog_slugs(page)
        favorite_visible = visible_slugs(page)
        assert set(favorite_visible) == set(saved_pair)
        if sort == "random":
            assert_random_mixed(loaded, genre_order, featured_order)
            assert favorite_visible == [slug for slug in loaded if slug in set(saved_pair)]
            assert_random_refresh(page, loaded)
        else:
            assert_deterministic_order(page, sort)
            expected_visible, expected_catalog = home_view(sort, favorites=saved_pair)
            assert loaded == expected_catalog
            assert favorite_visible == expected_visible
        page.go_back()
        wait_for_history(page)
        expect(page.locator("#section-title")).to_have_text("Game library")
        assert_sort(page, sort)
        page.go_forward()
        wait_for_catalog(page)
        wait_for_history(page)
        expect(page.locator("#section-title")).to_have_text("My Favorites")
        assert_sort(page, sort)
        assert visible_slugs(page) == favorite_visible
        page.evaluate("localStorage.removeItem('astra:saved')")

    context.close()
    print("  Genre sort order survives catalogue load, filters and history passed")


if __name__ == "__main__":
    with sync_playwright() as driver:
        for name in sys.argv[1:] or ["chromium"]:
            print(name)
            browser = driver.chromium.launch(channel="chrome") if name == "chrome" else getattr(driver, name).launch()
            check_cinema_slideshow(browser)
            check_star_invite(browser)
            exercise(browser)
            check_public_routes(browser)
            check_genre_sort_catalog(browser)
            browser.close()
