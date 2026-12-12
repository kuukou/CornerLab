#!/usr/bin/env python3
"""Browser-based responsive layout audit using explicitly fictional fixture data.

Runs in GitHub Actions against the Vite development server, never production
data or signed-in users. Screenshot artifacts are inspection evidence, not
a substitute for human visual design review.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "data" / "fixtures"
OUT = ROOT / "apps" / "web" / "visual-audit-output"
BASE = os.environ.get("VISUAL_BASE_URL", "http://127.0.0.1:4173").rstrip("/")
WIDTHS = (320, 390, 768, 1024, 1440)
THEMES = ("dark", "light")


def routes() -> list[tuple[str, str, str]]:
    events = json.loads((FIXTURES / "events.json").read_text(encoding="utf-8"))
    fighters = json.loads((FIXTURES / "fighters" / "index.json").read_text(encoding="utf-8"))
    first_event = next((event for event in events if event["status"] == "upcoming"), events[0])
    first_fighter = fighters[0]
    return [
        ("home", "/", first_event["name"]),
        ("events", "/eventos", "Eventos"),
        ("event-detail", "/eventos/" + first_event["id"], first_event["name"]),
        ("fighters", "/lutadores", "Lutadores"),
        ("fighter-profile", "/lutadores/" + first_fighter["id"], first_fighter["name"]),
        ("compare", "/comparar", "Comparar lutadores"),
        ("compare-selected", "/comparar?a=" + first_event["main"]["a_id"] + "&b=" + first_event["main"]["b_id"], "Comparar lutadores"),
    ]


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    problems: list[str] = []
    measurements: list[dict] = []
    screenshots: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=["--disable-dev-shm-usage"])
        try:
            for theme in THEMES:
                for width in WIDTHS:
                    context = browser.new_context(
                        viewport={"width": width, "height": 900},
                        device_scale_factor=1,
                        reduced_motion="reduce",
                        color_scheme=theme,
                        locale="pt-BR",
                    )
                    # The site reads the theme from local storage during startup.
                    # theme-init.js reads localStorage after the HTML root exists.
                    # Never access documentElement during Playwright's earlier init phase.
                    context.add_init_script(
                        "try { localStorage.setItem('cornerlab:theme', '" + theme + "'); } catch (_) {}"
                    )
                    page = context.new_page()
                    runtime_errors: list[str] = []
                    page.on("pageerror", lambda error: runtime_errors.append(str(error)))
                    for label, route, expected in routes():
                        key = f"{label}/{theme}/{width}"
                        try:
                            page.goto(BASE + route, wait_until="domcontentloaded", timeout=30000)
                            page.locator("main h1").first.wait_for(state="visible", timeout=22000)
                            page.wait_for_timeout(250)
                            title = page.locator("main h1").first.inner_text(timeout=3000).strip()
                            if expected.casefold() not in title.casefold():
                                problems.append(f"{key}: unexpected main heading {title!r}; expected {expected!r}")

                            measure = page.evaluate(
                                """() => {
                                  const root = document.documentElement;
                                  const head = document.querySelector('header a[aria-label="CornerLab, página inicial"]');
                                  const menu = document.querySelector('header button[aria-label="Abrir menu"], header button[aria-label="Fechar menu"]');
                                  const heading = document.querySelector('main h1');
                                  const r = (el) => {
                                    if (!el) return null;
                                    const box = el.getBoundingClientRect();
                                    return {left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height};
                                  };
                                  return {
                                    viewport: window.innerWidth,
                                    documentWidth: root.scrollWidth,
                                    contentWidth: document.body.scrollWidth,
                                    heading: r(heading),
                                    logo: r(head),
                                    menu: menu && getComputedStyle(menu).display !== 'none' ? r(menu) : null,
                                    filterPosition: (document.querySelector('main [class*="lg:sticky"]') &&
                                      getComputedStyle(document.querySelector('main [class*="lg:sticky"]')).position) || null
                                  };
                                }"""
                            )
                            measurements.append({"route": label, "theme": theme, "width": width, **measure})
                            if measure["documentWidth"] > width + 2 or measure["contentWidth"] > width + 2:
                                problems.append(f"{key}: horizontal overflow (document {measure['documentWidth']}, body {measure['contentWidth']})")
                            heading = measure["heading"]
                            if heading and (heading["left"] < -2 or heading["right"] > width + 2):
                                problems.append(f"{key}: main heading extends outside viewport: {heading}")
                            logo, menu = measure["logo"], measure["menu"]
                            if menu and logo and logo["right"] > menu["left"] - 2:
                                problems.append(f"{key}: header logo overlaps mobile-menu button")
                            if label in ("events", "fighters"):
                                expected_position = "sticky" if width >= 1024 else "relative"
                                if measure["filterPosition"] != expected_position:
                                    problems.append(f"{key}: filters position is {measure['filterPosition']}, expected {expected_position}")

                            if label == "home" and "A luta começa aqui" in page.locator("main").inner_text():
                                problems.append(f"{key}: removed slogan has returned")

                            # Regression: an expanded Fight IQ must NOT grow a
                            # grid card or overlap percentages. Validate its
                            # real dialog geometry at every width/theme.
                            if label == "home":
                                cards = page.locator('section[aria-labelledby="card"] article')
                                trigger = page.locator(
                                    'section[aria-labelledby="card"] [data-fight-iq-inline="card"] button[aria-haspopup="dialog"]'
                                ).first
                                trigger.wait_for(state="visible", timeout=15000)
                                before = cards.first.bounding_box()
                                trigger.click()
                                dialog = page.get_by_role("dialog", name="Rafael Tavares × Dmitri Volkov")
                                dialog.wait_for(state="visible", timeout=10000)
                                dialog.get_by_text("Resultado Fight IQ").wait_for(state="visible", timeout=15000)
                                after = cards.first.bounding_box()
                                if before is None or after is None or abs(after["height"] - before["height"]) > 1:
                                    problems.append(f"{key}: opening Fight IQ expanded the fight card")
                                box = dialog.bounding_box()
                                if box is None or box["x"] < -2 or box["x"] + box["width"] > width + 2:
                                    problems.append(f"{key}: Fight IQ dialog outside viewport: {box}")
                                if page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2"):
                                    problems.append(f"{key}: Fight IQ dialog causes horizontal overflow")
                                nums = dialog.locator("p.whitespace-nowrap")
                                if nums.count() == 2:
                                    left, right = nums.nth(0).bounding_box(), nums.nth(1).bounding_box()
                                    if not left or not right or left["x"] + left["width"] > right["x"] + 2:
                                        problems.append(f"{key}: Fight IQ percentages overlap")
                                else:
                                    problems.append(f"{key}: expected two separate Fight IQ percentages")
                                if width in (320, 390, 768, 1440):
                                    filename = f"fight-iq-dialog-{width}-{theme}.png"
                                    page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                    screenshots.append(filename)
                                dialog.get_by_role("button", name="Fechar simulação Fight IQ:", exact=False).click()
                                if page.get_by_role("dialog").count() != 0:
                                    problems.append(f"{key}: Fight IQ dialog failed to close")
                                if page.evaluate("document.body.style.overflow === 'hidden'"):
                                    problems.append(f"{key}: Fight IQ dialog did not restore page scrolling")

                            # Fight-night highlight is auto-shown when a qualifying
                            # event is in its guarded date window. Exercise desktop
                            # hover and mobile click without fabricating a live round.
                            if label == "home":
                                spotlight = page.get_by_role("region", name="Destaque da noite de luta")
                                if spotlight.count() == 1:
                                    trigger = spotlight.get_by_role("button", name="Detalhes do acompanhamento")
                                    trigger.click()
                                    if spotlight.get_by_role("button", name="Fechar detalhes do acompanhamento").get_attribute("aria-expanded") != "true":
                                        problems.append(f"{key}: live spotlight disclosure failed to open")
                                    link = spotlight.get_by_role("link", name="Abrir noite de luta")
                                    if link.count() != 1 or "#noite-de-luta" not in (link.get_attribute("href") or ""):
                                        problems.append(f"{key}: spotlight is not linked to the Event Center")
                                    if page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2"):
                                        problems.append(f"{key}: spotlight detail causes mobile overflow")
                                    if width in (320, 768, 1440):
                                        filename = f"fight-night-spotlight-{width}-{theme}.png"
                                        page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                        screenshots.append(filename)
                                    spotlight.get_by_role("button", name="Fechar detalhes do acompanhamento").click()
                                    if spotlight.get_by_role("button", name="Detalhes do acompanhamento").get_attribute("aria-expanded") != "false":
                                        problems.append(f"{key}: spotlight disclosure failed to close")
                                    if spotlight.get_by_text("AO VIVO", exact=True).count() > 0:
                                        # Never render fake live labels while source is disabled.
                                        if spotlight.get_by_text("Round", exact=False).count() == 0:
                                            problems.append(f"{key}: live badge without round or verified state")

                            if label == "compare" and page.get_by_text("Selecione dois lutadores", exact=True).count() != 0:
                                problems.append(f"{key}: duplicated empty comparison panel has returned")
                            if label == "compare-selected":
                                if page.get_by_role("tab", name="Panorama").count() != 1:
                                    problems.append(f"{key}: a selected pair must expose the analysis tablist")
                                else:
                                    for tab, slug in (("Raio-X completo", "numbers"), ("Evolução", "trajectory")):
                                        page.get_by_role("tab", name=tab).click()
                                        page.wait_for_function(
                                            "(slug) => new URLSearchParams(location.search).get('visao') === slug",
                                            arg=slug,
                                        )
                                        if width in (320, 1440):
                                            filename = f"compare-{slug}-{width}-{theme}.png"
                                            page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                            screenshots.append(filename)
                                    page.get_by_role("tab", name="Panorama").click()
                                    page.wait_for_function(
                                        "() => !new URLSearchParams(location.search).has('visao')"
                                    )
                                    # Clicking tabs scrolls them into view in Chromium.
                                    # Reset to the top so the baseline screenshot still
                                    # audits the global header, introduction and spacing.
                                    page.evaluate("window.scrollTo(0, 0)")

                            if width in (320, 768, 1440) and label in ("home", "events", "event-detail", "fighter-profile", "compare", "compare-selected"):
                                filename = f"{label}-{width}-{theme}.png"
                                page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                screenshots.append(filename)

                            # New immersive surfaces are captured beyond the first screen.
                            # Verify both themes and narrow/wide breakpoints with real Chromium.
                            if label == "event-detail":
                                night = page.get_by_role("region", name="Event Center 3.0 — modo noite de luta")
                                if night.count() != 1:
                                    problems.append(f"{key}: missing night-of-fight center")
                                elif width in (320, 768, 1440):
                                    night.scroll_into_view_if_needed()
                                    page.wait_for_timeout(100)
                                    filename = f"event-night-{width}-{theme}.png"
                                    page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                    screenshots.append(filename)
                            if label == "compare-selected":
                                studio = page.get_by_role("region", name="Fight IQ 3.0 — mapa técnico interativo")
                                # Wait for the asynchronous profile/panorama to finish rendering.
                                studio.wait_for(state="visible", timeout=15000)
                                if studio.count() != 1:
                                    problems.append(f"{key}: missing Fight IQ 3.0 studio")
                                else:
                                    human = studio.locator('[data-testid="human-silhouette"]')
                                    if human.count() != 2:
                                        problems.append(f"{key}: Fight IQ must display one silhouette for EACH athlete")
                                    elif studio.locator('svg[role="img"] path').count() != 4:
                                        problems.append(f"{key}: both silhouettes must remain minimalist")
                                    elif studio.locator('[data-side="a"]').count() != 1 or studio.locator('[data-side="b"]').count() != 1:
                                        problems.append(f"{key}: corner identities are missing or duplicated")
                                    elif studio.get_by_label("Mapa técnico de", exact=False).count() != 2:
                                        problems.append(f"{key}: each silhouette must identify its athlete")
                                    tabs = studio.locator('[role="tab"]')
                                    if tabs.count() != 4:
                                        problems.append(f"{key}: Fight IQ studio should offer four interactive areas")
                                    else:
                                        tabs.nth(2).click()
                                        if tabs.nth(2).get_attribute("aria-selected") != "true":
                                            problems.append(f"{key}: selecting takedowns did not update Fight IQ")
                                        metric_buttons = studio.locator('button[aria-label^="Explorar métrica:"]')
                                        if metric_buttons.count() != 3:
                                            problems.append(f"{key}: Fight IQ metrics must be individually explorable")
                                        else:
                                            metric_buttons.first.click()
                                            if metric_buttons.first.get_attribute("aria-pressed") != "true":
                                                problems.append(f"{key}: metric selection was not applied")
                                            if studio.get_by_role("button", name="Visão geral").count() != 1:
                                                problems.append(f"{key}: no way back to domain overview")
                                            else:
                                                studio.get_by_role("button", name="Visão geral").click()
                                                if metric_buttons.first.get_attribute("aria-pressed") != "false":
                                                    problems.append(f"{key}: metric overview did not reset")
                                        if width in (320, 768, 1440):
                                            studio.scroll_into_view_if_needed()
                                            page.wait_for_timeout(100)
                                            filename = f"fight-iq-studio-{width}-{theme}.png"
                                            page.screenshot(path=str(OUT / filename), full_page=False, animations="disabled")
                                            screenshots.append(filename)
                        except Exception as exc:
                            problems.append(f"{key}: browser navigation/layout failure: {exc}")
                    if runtime_errors:
                        problems.extend(f"{theme}/{width}: JS error: {err}" for err in sorted(set(runtime_errors)))
                    page.close()
                    context.close()
        finally:
            browser.close()

    report = {
        "source": "local Vite development server, fiction-only data/fixtures",
        "views": len(measurements),
        "viewport_widths": list(WIDTHS),
        "themes": list(THEMES),
        "screenshots": screenshots,
        "errors": problems,
        "geometry": measurements,
    }
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Responsive browser QA: {len(measurements)} views, {len(screenshots)} screenshots, {len(problems)} issues")
    if problems:
        for problem in problems[:40]:
            print("::error::" + problem)
        return 1
    print("PASS: no unexpected horizontal overflow, clipped H1 or mobile header collision in sampled routes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
