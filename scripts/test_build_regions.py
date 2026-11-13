"""Run with the separate requirements-regions.txt build environment."""
import json
from pathlib import Path
import unittest

from shapely.geometry import Polygon, shape

from build_regions import KINDS, assign_points


class AssignmentTests(unittest.TestCase):
    def test_shared_boundary_counted_once_and_deterministically(self):
        left = Polygon([(0, 0), (1, 0), (1, 1), (0, 1)])
        right = Polygon([(1, 0), (2, 0), (2, 1), (1, 1)])
        result, ties = assign_points([left, right], ["20", "10"], [[1, .5], [.5, .5], [1.5, .5]])
        self.assertEqual(result, [1, 0, 1])
        self.assertEqual(ties, 1)

    def test_outside_and_holes_are_not_assigned_to_nearest_region(self):
        polygon = Polygon([(0, 0), (3, 0), (3, 3), (0, 3)],
                          holes=[[(1, 1), (2, 1), (2, 2), (1, 2)]])
        result, ties = assign_points([polygon], ["10"], [[.5, .5], [1.5, 1.5], [5, 5]])
        self.assertEqual(result, [0, None, None])
        self.assertEqual(ties, 0)


class BundleTests(unittest.TestCase):
    def test_nationwide_bundle_reconciles_without_truncation(self):
        directory = Path(__file__).resolve().parents[1] / "frontend/public/data/regions"
        index = json.loads((directory / "index.json").read_text(encoding="utf-8"))
        report = json.loads((directory / "build-report.json").read_text(encoding="utf-8"))
        self.assertEqual(len(index["features"]), report["district_count"])
        count = 0
        total = dict.fromkeys(KINDS, 0)
        seen = set()
        for district in index["features"]:
            props = district["properties"]
            self.assertTrue(shape(district["geometry"]).is_valid)
            dongs = json.loads((directory / "dongs" / f"{props['code']}.json").read_text(encoding="utf-8"))
            self.assertEqual(len(dongs["features"]), props["children_count"])
            count += len(dongs["features"])
            for dong in dongs["features"]:
                child = dong["properties"]
                self.assertNotIn(child["code"], seen)
                seen.add(child["code"])
                self.assertEqual(child["parent_code"], props["code"])
                self.assertTrue(shape(dong["geometry"]).is_valid)
                self.assertGreater(child["area_km2"], 0)
                self.assertTrue(124 < child["center"][0] < 132.5)
                self.assertTrue(32 < child["center"][1] < 40)
            for kind in KINDS:
                value = sum(dong["properties"]["counts"][kind] for dong in dongs["features"])
                self.assertEqual(value, props["counts"][kind])
                total[kind] += value
        self.assertEqual(count, report["dong_count"])
        self.assertEqual(total, index["meta"]["totals"])
        for kind in KINDS:
            self.assertEqual(total[kind] + report["unmatched_counts"].get(kind, 0), report["input_counts"][kind])
        # Suwon must preserve all four districts and their familiar neighborhood.
        suwon = [feature for feature in index["features"] if feature["properties"]["code"].startswith("4111")]
        self.assertEqual(len(suwon), 4)
        jangan = json.loads((directory / "dongs" / "41111.json").read_text(encoding="utf-8"))
        yeonmu = next(feature for feature in jangan["features"] if feature["properties"]["name"] == "연무동")
        self.assertGreater(yeonmu["properties"]["counts"]["shelter"], 0)
        self.assertGreater(yeonmu["properties"]["counts"]["convenience"], 0)


if __name__ == "__main__":
    unittest.main()
