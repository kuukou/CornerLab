#!/usr/bin/env python3
"""Build an OPTIONAL, attributable fighter-photo catalog from Wikidata + Commons.

Only unambiguous exact-name AND full-date-of-birth matches enter the catalog.
Files without verifiable freely reusable licensing are discarded.
Runs separately from the statistics pipeline and NEVER writes data/published.
Python stdlib only (safe in a narrow GitHub Actions workflow).
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
from html.parser import HTMLParser
import json
import re
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlencode, urlparse
from urllib.request import Request, urlopen

UA = "CornerLabPhotos/1.0 (https://github.com/kuukou/CornerLab; Wikimedia attribution)"
SPARQL = "https://query.wikidata.org/sparql"
COMMONS = "https://commons.wikimedia.org/w/api.php"
# An MMA fighter may have no Wikidata P18, yet Commons may contain a
# separately licensed file explicitly depicting that Wikidata person (P180).
QUERY = """
SELECT ?person ?personLabel ?dob ?image WHERE {
  ?person wdt:P106 wd:Q11607585 ;
          wdt:P569 ?dob .
  OPTIONAL { ?person wdt:P18 ?image . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,pt". }
}
LIMIT 30000
"""
FALLBACK_QUERY = """
SELECT ?person ?personLabel ?dob ?image WHERE {
  ?person wdt:P106 wd:Q11607585 ;
          wdt:P18 ?image ;
          wdt:P569 ?dob .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,pt". }
}
LIMIT 12000
"""
MAX_COMMONS_SEARCHES = 220
SEARCH_RESULTS_PER_FIGHTER = 7


class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts: list[str] = []

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def strip_markup(raw: str) -> str:
    parser = TextOnly()
    parser.feed(raw)
    clean = " ".join(html.unescape("".join(parser.parts)).split())
    return clean[:200]


def norm(name: str) -> str:
    normalized = unicodedata.normalize("NFKD", name)
    return " ".join(
        re.sub(r"[^a-z0-9]+", " ", "".join(c for c in normalized if not unicodedata.combining(c)).lower()).split()
    )


def http_json(url: str, *, attempts: int = 3) -> dict:
    for n in range(attempts):
        try:
            req = Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urlopen(req, timeout=45) as response:
                if response.status != 200:
                    raise ValueError(f"HTTP {response.status}")
                return json.load(response)
        except (HTTPError, URLError, TimeoutError, ValueError) as exc:
            if n == attempts - 1:
                raise RuntimeError(f"Public API unavailable: {urlparse(url).hostname}") from exc
            time.sleep(2 ** n)
    raise AssertionError("unreachable")


def qvalue(binding: dict, key: str) -> str:
    return str(binding.get(key, {}).get("value", ""))


def wd_candidates() -> list[dict]:
    try:
        body = http_json(SPARQL + "?" + urlencode({"query": QUERY, "format": "json"}))
    except RuntimeError:
        # A broad optional-image SPARQL query may exceed Wikidata's resource
        # budget. Preserve the previous known-good P18-only collection path.
        print("[photos] Broad Wikidata query unavailable; using P18 fallback", file=sys.stderr)
        body = http_json(SPARQL + "?" + urlencode({"query": FALLBACK_QUERY, "format": "json"}))
    rows = body.get("results", {}).get("bindings", [])
    if not isinstance(rows, list) or not rows:
        raise RuntimeError("Wikidata returned no MMA candidates; refusing empty update")
    return rows


def file_title(uri: str) -> str | None:
    # Wikidata P18 is a Commons Special:FilePath URL; never trust other remote hosts.
    parsed = urlparse(uri)
    if parsed.hostname != "commons.wikimedia.org":
        return None
    marker = "/wiki/Special:FilePath/"
    if not parsed.path.startswith(marker):
        return None
    name = unquote(parsed.path[len(marker):]).replace("_", " ")
    if len(name) > 240 or "/" in name or "\\" in name or "\x00" in name:
        return None
    if not re.search(r"\.(?:jpe?g|png|webp)$", name, re.IGNORECASE):
        return None
    return "File:" + name


def make_matches(fighters: list[dict], bindings: list[dict]) -> dict[str, dict]:
    by_name: dict[str, list[dict]] = defaultdict(list)
    counts = Counter(norm(str(f.get("name", ""))) for f in fighters)
    for f in fighters:
        name = norm(str(f.get("name", "")))
        dob = f.get("date_of_birth")
        if (re.fullmatch(r"[0-9a-f]{16}", str(f.get("id", "")))
                and isinstance(dob, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", dob)
                and name and counts[name] == 1):
            by_name[name].append(f)

    candidates: dict[str, dict[str, dict]] = defaultdict(dict)
    for b in bindings:
        qid = qvalue(b, "person").rsplit("/", 1)[-1]
        dob = qvalue(b, "dob").split("T", 1)[0]
        title = file_title(qvalue(b, "image"))
        name = norm(qvalue(b, "personLabel"))
        if not re.fullmatch(r"Q\d+", qid) or not by_name.get(name):
            continue
        fighter = by_name[name][0]
        if fighter["date_of_birth"] != dob:
            continue
        candidate = candidates[fighter["id"]].setdefault(qid, {
            "id": fighter["id"],
            "name": fighter["name"],
            "wikidataId": qid,
            "files": set(),
            "last_fight_date": fighter.get("last_fight_date") or "",
        })
        if title:
            candidate["files"].add(title)

    # Two different Wikidata people with the same name+DOB are ambiguous.
    resolved = {}
    for fid, identities in candidates.items():
        if len(identities) != 1:
            continue
        person = next(iter(identities.values()))
        person["files"] = sorted(person["files"])
        person["file"] = person["files"][0] if person["files"] else None
        resolved[fid] = person
    return resolved


def metadata_value(data: dict, key: str) -> str:
    item = data.get(key, {})
    return str(item.get("value", "")) if isinstance(item, dict) else ""


def allowed_license(info: dict) -> tuple[str, str] | None:
    meta = info.get("extmetadata") or {}
    raw = strip_markup(metadata_value(meta, "LicenseShortName"))
    if re.fullmatch(r"CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)", raw):
        path = raw.replace("CC ", "").replace(" ", "/").lower()
        return raw, "https://creativecommons.org/licenses/" + path + "/"
    if raw in ("CC0", "CC0 1.0"):
        return "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"
    # Public domain in *some* jurisdictions can be nuanced. Require Commons to
    # mark the file non-copyrighted and keep the original page for context.
    if raw.lower() in ("public domain", "pd") and metadata_value(meta, "Copyrighted").lower() == "false":
        return "Domínio público (conforme Commons)", "https://commons.wikimedia.org/wiki/Commons:Licensing"
    return None


def valid_host(url: str) -> bool:
    try:
        p = urlparse(url)
        return p.scheme == "https" and p.hostname in ("upload.wikimedia.org", "thumb.wikimedia.org")
    except ValueError:
        return False


def photo_quality_score(title: str, width: int, height: int, *, kind: str = "wikidata") -> int:
    """Heuristic editorial score; not visual face recognition or a quality guarantee."""
    name = norm(title)
    if width <= 0 or height <= 0:
        return 0
    ratio = width / height
    score = 35 + (8 if kind == "wikidata" else 4)
    if 0.52 <= ratio <= 0.84:
        score += 20
    elif 0.84 < ratio <= 1.12:
        score += 13
    elif 0.40 <= ratio < 0.52 or 1.12 < ratio <= 1.40:
        score += 5
    elif ratio > 1.8 or ratio < 0.36:
        score -= 23
    else:
        score -= 9
    shortest = min(width, height)
    score += 15 if shortest >= 1500 else 10 if shortest >= 900 else 6 if shortest >= 600 else 2
    positive = (
        ("headshot", 26), ("media day", 24), ("official portrait", 23),
        ("portrait", 20), ("retrato", 18), ("weigh in", 16),
        ("weighin", 16), ("pesagem", 16), ("octagon", 13),
        ("octogono", 13), ("fighter", 8), ("ufc", 7),
        ("fight", 7), ("belt", 7), ("cinturao", 7), ("mma", 4),
    )
    negative = (
        ("selfie", -30), ("meme", -40), ("cartoon", -40),
        ("illustration", -40), ("drawing", -30), ("logo", -45),
        ("screenshot", -32), ("screen shot", -32), ("poster", -24),
        ("fan art", -45), ("group photo", -25), ("group shot", -25),
        ("crowd", -30), ("press conference", -8),
        ("meeting", -10), ("oval office", -12),
    )
    score += sum(weight for text, weight in positive if text in name)
    score += sum(weight for text, weight in negative if text in name)
    return max(0, min(100, score))


def commons_search_titles(qid: str) -> list[str]:
    """Only search files explicitly tagged depicts (P180) for this verified QID."""
    if not re.fullmatch(r"Q\d+", qid):
        return []
    url = COMMONS + "?" + urlencode({
        "action": "query", "format": "json", "list": "search",
        "srsearch": "haswbstatement:P180=" + qid,
        "srnamespace": "6", "srlimit": str(SEARCH_RESULTS_PER_FIGHTER),
    })
    try:
        rows = http_json(url, attempts=2).get("query", {}).get("search", [])
    except RuntimeError as exc:
        print("[photos] Structured depicts lookup unavailable: " + str(exc), file=sys.stderr)
        return []
    titles = []
    for item in rows if isinstance(rows, list) else []:
        title = item.get("title", "")
        if isinstance(title, str) and title.startswith("File:") and len(title) <= 245 and (
                re.search(r"\.(?:jpe?g|png|webp)$", title, re.IGNORECASE)):
            titles.append(title)
    return list(dict.fromkeys(titles))


def best_per_fighter(photos: list[dict]) -> dict[str, dict]:
    """Choose the most promising licensed image with deterministic tie-breaking."""
    best: dict[str, dict] = {}
    for photo in photos:
        fid = photo["id"]
        prev = best.get(fid)
        if prev is None or (photo.get("qualityScore", 0), photo["source"]) > (
                prev.get("qualityScore", 0), prev["source"]):
            best[fid] = photo
    return best


def previous_catalog(path: Path | None) -> dict:
    if path is None or not path.is_file():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if data.get("schema_version") == 1 and isinstance(data.get("photos"), list) else {}
    except (OSError, ValueError, TypeError, AttributeError):
        return {}


def commons_details(rows: list[dict]) -> list[dict]:
    found: list[dict] = []
    for offset in range(0, len(rows), 20):
        batch = rows[offset:offset+20]
        titles = "|".join(r["file"] for r in batch)
        query = urlencode({
            "action": "query", "format": "json", "formatversion": "2",
            "prop": "imageinfo", "titles": titles,
            "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "360",
        })
        response = http_json(COMMONS + "?" + query)
        pages = response.get("query", {}).get("pages", [])
        by_title = {p.get("title", "").replace("_", " "): p for p in pages}
        for item in batch:
            page = by_title.get(item["file"].replace("_", " "))
            if not page:
                continue
            images = page.get("imageinfo") or []
            if not images:
                continue
            info = images[0]
            if info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
                continue
            width, height = int(info.get("width", 0)), int(info.get("height", 0))
            if min(width, height) < 320:
                continue
            license_info = allowed_license(info)
            if not license_info:
                continue
            meta = info.get("extmetadata") or {}
            artist = strip_markup(metadata_value(meta, "Artist") or metadata_value(meta, "Credit"))
            if not artist or len(artist) < 2 or artist.lower() in ("unknown", "anonymous", "?", "desconhecido"):
                continue
            src, backup = info.get("thumburl"), info.get("url")
            if not isinstance(src, str) or not valid_host(src):
                continue
            if not isinstance(backup, str) or not valid_host(backup):
                continue
            quality = photo_quality_score(item["file"], width, height, kind=item.get("kind", "wikidata"))
            if quality < 37:
                continue  # Strongly unsuitable or implausibly cropped images
            license_name, license_url = license_info
            found.append({
                "id": item["id"], "name": item["name"],
                "src": src, "backupSrc": backup,
                "source": "https://commons.wikimedia.org/wiki/" + quote(item["file"].replace(" ", "_"), safe=":()_-."),
                "author": artist, "license": license_name, "licenseUrl": license_url,
                "wikidataId": item["wikidataId"],
                "qualityScore": quality,
                "selectionMethod": ("wikidata_p18" if item.get("kind", "wikidata") == "wikidata"
                                    else "commons_depicts"),
            })
        time.sleep(0.7)  # Respect the Commons API; no hotlink scraping.
    return found


def build_photo_catalog(
        fighters: list[dict],
        matches: dict[str, dict],
        previous: dict | None = None,
        *,
        search_limit: int = MAX_COMMONS_SEARCHES,
) -> dict:
    """Use validated P18 portraits plus verified depicts files; preserve better old choices."""
    previous = previous or {}
    seed = []
    for prior in previous.get("photos", []):
        if not isinstance(prior, dict) or prior.get("id") not in matches:
            continue
        matched = matches[prior["id"]]
        if prior.get("wikidataId") != matched["wikidataId"] or prior.get("name") != matched["name"]:
            continue
        if not valid_host(str(prior.get("src", ""))) or not valid_host(str(prior.get("backupSrc", ""))):
            continue
        trusted = dict(prior)
        if not isinstance(trusted.get("qualityScore"), int):
            trusted["qualityScore"] = 50  # Legacy (previously licensed) catalog
        seed.append(trusted)

    p18_requests = []
    for item in matches.values():
        for filename in item["files"]:
            p18_requests.append({**item, "file": filename, "kind": "wikidata"})
    primary = commons_details(p18_requests)
    provisional = best_per_fighter(seed + primary)

    # A rotating cursor prevents the first 220 lower-quality records from being
    # searched every week. Only people with strictly matched Wikidata IDs qualify.
    review = sorted(
        (m for m in matches.values() if provisional.get(m["id"], {}).get("qualityScore", 0) < 80),
        key=lambda m: (
            provisional.get(m["id"], {}).get("qualityScore", 0),
            -(int((m.get("last_fight_date") or "0000")[:4] or "0")),
            m["id"],
        ),
    )
    start = int(previous.get("search_cursor", 0)) % max(1, len(review))
    rotated = review[start:] + review[:start]
    reviewed = rotated[:max(0, min(search_limit, MAX_COMMONS_SEARCHES))]
    enriched = []
    existing = {(r["id"], r["file"]) for r in p18_requests}
    for item in reviewed:
        for filename in commons_search_titles(item["wikidataId"]):
            key = (item["id"], filename)
            if key not in existing:
                enriched.append({**item, "file": filename, "kind": "depicts"})
                existing.add(key)
        time.sleep(0.17)
    secondary = commons_details(enriched)
    photos = sorted(
        best_per_fighter(seed + primary + secondary).values(),
        key=lambda p: (p["name"].casefold(), p["id"]),
    )
    if not photos:
        raise RuntimeError("No freely licensed images confirmed; preserving existing catalog")
    # Avoid silently wiping much of the known-good photo catalog on API outages.
    prior_total = len(previous.get("photos", []))
    if prior_total >= 20 and len(photos) < prior_total * 0.8:
        raise RuntimeError("Photo catalog shrank unexpectedly; preserving previous version")
    return {
        "schema_version": 1,
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "total_fighters": len(fighters),
        "verified_matches": len(photos),
        "match_policy": "unique_exact_name_full_dob_and_verified_commons_depicts",
        "search_cursor": (start + len(reviewed)) % max(1, len(review)),
        "searches_this_run": len(reviewed),
        "photos": photos,
    }


def run(index_path: Path, output: Path, previous_path: Path | None = None) -> None:
    fighters = json.loads(index_path.read_text(encoding="utf-8"))
    if not isinstance(fighters, list) or len(fighters) < 100:
        raise ValueError("Invalid fighter index; refusing photo catalog update")
    matches = make_matches(fighters, wd_candidates())
    if not matches:
        raise RuntimeError("No verified Wikidata matches; preserving existing catalog")
    document = build_photo_catalog(fighters, matches, previous_catalog(previous_path))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(document, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"[photos] {len(document['photos'])} reusable photos selected; "
          f"{len(fighters)} fighters; {len(matches)} verified identities; "
          f"{document['searches_this_run']} structured Commons queries", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--index", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--previous", type=Path)
    args = parser.parse_args()
    try:
        run(args.index, args.output, args.previous)
    except Exception as exc:
        print(f"[photos] Generation failed safely: {exc}", file=sys.stderr)
        sys.exit(1)
