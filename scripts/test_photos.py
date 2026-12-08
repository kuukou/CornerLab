"""Offline safety regressions for the image catalog importer."""
import unittest
from refresh_fighter_photos import allowed_license, file_title, make_matches, norm, valid_host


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

    def test_name_is_diacritic_insensitive_not_fuzzy(self):
        self.assertEqual(norm("Édson Barboza"), norm("Edson Barboza"))
        self.assertNotEqual(norm("Carlos Silva"), norm("Carla Silva"))


if __name__ == "__main__":
    unittest.main()
