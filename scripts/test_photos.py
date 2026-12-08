"""Offline safety regressions for the image catalog importer."""
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse
from refresh_fighter_photos import (
    allowed_license, build_photo_catalog, commons_search_titles, file_title,
    make_matches, norm, photo_quality_score, valid_host,
)


def row(name, dob, photo="http://commons.wikimedia.org/wiki/Special:FilePath/Real_Fighter.jpg", qid="Q123"):
    return {
        "person": {"value": "http://www.wikidata.org/entity/" + qid},
        "personLabel": {"value": name},
        "dob": {"value": dob + "T00:00:00Z"},
        "image": {"value": photo},
    }


def fighter(fid, name, dob):
    return {"id": fid, "name": name, "date_of_birth": dob}


class PhotoImportTest(unittest.TestCase):
    def test_normalized_name_requires_exact_birthdate(self):
        a = fighter("1234567890abcdef", "José Aldo", "1986-09-09")
        right = row("Jose Aldo", "1986-09-09")
        wrong = row("Jose Aldo", "1980-09-09", qid="Q456")
        self.assertEqual(list(make_matches([a], [right, wrong])), [a["id"]])

    def test_homonyms_are_quarantined(self):
        f1 = fighter("1234567890abcdef", "James Lee", "1980-01-01")
        f2 = fighter("1234567890abcdee", "James Lee", "1990-01-01")
        self.assertEqual(make_matches([f1, f2], [row("James Lee", "1980-01-01")]), {})

    def test_ambiguous_wikidata_identities_are_quarantined(self):
        f = fighter("1234567890abcdef", "Alex Smith", "1980-01-01")
        self.assertEqual(make_matches([f], [row("Alex Smith", "1980-01-01", qid="Q1"),
                                             row("Alex Smith", "1980-01-01", qid="Q2")]), {})

    def test_untrusted_file_links_and_formats_are_rejected(self):
        self.assertIsNone(file_title("https://evil.example.com/File:abc.jpg"))
        self.assertIsNone(file_title("https://commons.wikimedia.org/wiki/Special:FilePath/bad.svg"))
        self.assertIsNone(file_title("https://commons.wikimedia.org/wiki/Special:FilePath/%2Fetc%2Fpasswd.jpg"))
        self.assertEqual(file_title("http://commons.wikimedia.org/wiki/Special:FilePath/Alice_Photo.jpg"),
                         "File:Alice Photo.jpg")
        self.assertFalse(valid_host("http://thumb.wikimedia.org/abc.jpg"))
        self.assertFalse(valid_host("https://other.example.com/abc.jpg"))

    def test_reuse_requires_known_license(self):
        def meta(license_name, copyright_status="true"):
            return {"extmetadata": {
                "LicenseShortName": {"value": license_name},
                "Copyrighted": {"value": copyright_status},
            }}
        self.assertEqual(allowed_license(meta("CC BY 4.0"))[0], "CC BY 4.0")
        self.assertEqual(allowed_license(meta("CC BY-SA 4.0"))[0], "CC BY-SA 4.0")
        self.assertEqual(allowed_license(meta("CC0"))[0], "CC0 1.0")
        self.assertIsNone(allowed_license(meta("Copyright")))
        self.assertIsNone(allowed_license(meta("Public domain", "true")))
        self.assertIsNotNone(allowed_license(meta("Public domain", "false")))

    def test_missing_p18_still_requires_exact_dob(self):
        item = fighter("1234567890abcdef", "João Lima", "1991-06-15")
        missing_photo = row("Joao Lima", "1991-06-15")
        missing_photo["image"]["value"] = ""
        matches = make_matches([item], [missing_photo])
        self.assertEqual(matches[item["id"]]["files"], [])
        self.assertEqual(matches[item["id"]]["wikidataId"], "Q123")
        self.assertEqual(make_matches([item], [row("Joao Lima", "2000-06-15")]), {})

    def test_editorial_scoring_prefers_sports_portrait_to_selfie_and_group(self):
        portrait = photo_quality_score("Fighter official headshot.jpg", 1800, 2600)
        selfie = photo_quality_score("Athlete selfie.jpg", 1000, 1000)
        group = photo_quality_score("Group photo meeting.jpg", 2000, 800)
        self.assertGreater(portrait, selfie)
        self.assertGreater(selfie, group)
        self.assertEqual(photo_quality_score("Portrait.jpg", 0, 0), 0)

    def test_search_uses_structured_identity_not_name_fuzzy_matching(self):
        received = []
        def fake_request(url, *, attempts=3):
            received.append(parse_qs(urlparse(url).query))
            return {"query": {"search": [
                {"title": "File:Photo_One.jpg"},
                {"title": "Category:John"},
                {"title": "File:Poster.svg"},
            ]}}
        with patch("refresh_fighter_photos.http_json", side_effect=fake_request):
            self.assertEqual(commons_search_titles("Q98765"), ["File:Photo_One.jpg"])
        self.assertEqual(received[0]["srsearch"][0], "haswbstatement:P180=Q98765")
        self.assertEqual(received[0]["srnamespace"][0], "6")
        self.assertEqual(commons_search_titles("bad;Q123"), [])

    def test_selection_prefers_higher_quality_verified_depicts_and_rotates(self):
        item = fighter("1234567890abcdef", "Maria Oliveira", "1992-01-10")
        match = {item["id"]: {
            **item, "wikidataId": "Q123", "files": ["File:Selfie.jpg"],
            "last_fight_date": "2025-01-01",
        }}
        base = {
            **item, "wikidataId": "Q123",
            "source": "https://commons.wikimedia.org/wiki/File:Selfie.jpg",
            "src": "https://thumb.wikimedia.org/a.jpg",
            "backupSrc": "https://upload.wikimedia.org/a.jpg",
            "qualityScore": 42,
        }
        better = {
            **base, "source": "https://commons.wikimedia.org/wiki/File:Portrait.jpg",
            "qualityScore": 91, "selectionMethod": "commons_depicts",
        }
        with patch("refresh_fighter_photos.commons_details", side_effect=[[base], [better]]), \
             patch("refresh_fighter_photos.commons_search_titles", return_value=["File:Portrait.jpg"]), \
             patch("refresh_fighter_photos.time.sleep"):
            doc = build_photo_catalog([item], match, search_limit=1)
        self.assertEqual(doc["photos"][0]["source"], better["source"])
        self.assertEqual(doc["searches_this_run"], 1)
        self.assertEqual(doc["verified_matches"], 1)

    def test_name_is_diacritic_insensitive_not_fuzzy(self):
        self.assertEqual(norm("Édson Barboza"), norm("Edson Barboza"))
        self.assertNotEqual(norm("Carlos Silva"), norm("Carla Silva"))


if __name__ == "__main__":
    unittest.main()
