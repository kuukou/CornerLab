import copy
import unittest

from live_source_policy import load_catalog, policy_summary, validate_catalog


class LiveProviderPolicyTest(unittest.TestCase):
    def setUp(self):
        self.catalog = load_catalog()

    def test_all_candidacies_fail_closed_until_rights_verified(self):
        summary = policy_summary(self.catalog)
        self.assertEqual(summary["production_mode"], "disabled")
        self.assertEqual(summary["approved_for_live_publication"], [])
        self.assertEqual(summary["external_probes_authorized"], [])
        self.assertGreaterEqual(summary["candidates"], 5)

    def test_no_automated_espn_access(self):
        espn = next(x for x in self.catalog["provider_candidates"] if x["id"] == "espn_undocumented")
        self.assertEqual(espn["automated_access_terms"], "restricted")
        self.assertFalse(espn["scheduled_external_probe_allowed"])
        self.assertFalse(espn["eligible_for_live_publication"])

    def test_rejects_activation_without_proven_rights_and_capabilities(self):
        data = copy.deepcopy(self.catalog)
        provider = next(x for x in data["provider_candidates"] if x["id"] == "api_sports_mma")
        provider["eligible_for_live_publication"] = True
        with self.assertRaisesRegex(ValueError, "Unsafe live publication"):
            validate_catalog(data)

    def test_rejects_espn_probe_even_if_flag_changed(self):
        data = copy.deepcopy(self.catalog)
        provider = next(x for x in data["provider_candidates"] if x["id"] == "espn_undocumented")
        provider["scheduled_external_probe_allowed"] = True
        with self.assertRaisesRegex(ValueError, "Restricted provider"):
            validate_catalog(data)

    def test_rejects_duplicate_ids_and_conflicting_capabilities(self):
        data = copy.deepcopy(self.catalog)
        data["provider_candidates"].append(copy.deepcopy(data["provider_candidates"][0]))
        with self.assertRaisesRegex(ValueError, "unique"):
            validate_catalog(data)
        data = copy.deepcopy(self.catalog)
        provider = data["provider_candidates"][0]
        provider["not_verified"].append(provider["documented_capabilities"][0])
        with self.assertRaisesRegex(ValueError, "Contradictory"):
            validate_catalog(data)


if __name__ == "__main__":
    unittest.main()
