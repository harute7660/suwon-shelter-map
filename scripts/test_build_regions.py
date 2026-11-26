"""Run with the separate requirements-regions.txt build environment."""
import json
import gzip
import math
from collections import Counter
from pathlib import Path
import unittest

from shapely.geometry import Polygon, shape

from build_regions import EARTH_RADIUS_M, KINDS, assign_points, nearest_water_within_radius, water_access_records


def item(identifier, longitude, latitude):
    return {"id": identifier, "name": identifier, "address": "주소",
            "location": {"longitude": longitude, "latitude": latitude}}


class WaterAccessTests(unittest.TestCase):
    def test_radius_uses_unrounded_distance_and_includes_exact_boundary(self):
        water = [[0, 0]]
        points = [[0, math.degrees(distance / EARTH_RADIUS_M)] for distance in (0, 499.999, 500, 500.001)]
        matches = nearest_water_within_radius(points, water)
        self.assertEqual(matches[0], (0, 0))
        self.assertAlmostEqual(matches[1][1], 499.999)
        self.assertAlmostEqual(matches[2][1], 500)
        self.assertIsNone(matches[3])

    def test_water_across_area_boundary_counts_and_multiple_water_is_not_double_counted(self):
        polygon = Polygon([(126.99, 37), (127, 37), (127, 37.01), (126.99, 37.01)])
        shelters = [item("inside", 126.9999, 37.005), item("outside", 127.0001, 37.005)]
        # Both water points are outside the shelter's administrative area.
        waters = [item("b", 127.0001, 37.005), item("a", 127.0001, 37.005)]
        assignments, _ = assign_points([polygon], ["1111000000"],
                                       [[s["location"]["longitude"], s["location"]["latitude"]] for s in shelters])
        self.assertEqual(assignments, [0, None])
        counts, features = water_access_records(shelters, waters, assignments, ["1111000000"], ["11110"])
        self.assertEqual(counts, {0: 1})
        self.assertEqual(len(features["11110"]), 1)
        result = features["11110"][0]["properties"]
        self.assertEqual(result["id"], "inside")
        self.assertEqual(result["nearest_water_id"], "a")  # Stable ID tie-break.
        self.assertLess(result["water_distance_m"], 20)

    def test_empty_water_and_no_shelter_are_distinct_from_a_missing_bundle(self):
        self.assertEqual(nearest_water_within_radius([[127, 37]], []), [None])
        self.assertEqual(nearest_water_within_radius([], [[127, 37]]), [])
        counts, features = water_access_records([], [item("water", 127, 37)], [], [], [])
        self.assertEqual(dict(counts), {})
        self.assertEqual(dict(features), {})

    def test_batch_boundary_keeps_every_shelter_and_chooses_nearest_water(self):
        points = [[127, 37]] * 257
        matches = nearest_water_within_radius(points, [[127.003, 37], [127.001, 37]])
        self.assertEqual(len(matches), 257)
        self.assertTrue(all(match is not None and match[0] == 1 for match in matches))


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
    def test_water_ratios_and_point_bundles_reconcile_with_original_coordinates(self):
        root = Path(__file__).resolve().parents[1]
        directory = root / "frontend/public/data/regions"
        index = json.loads((directory / "index.json").read_text(encoding="utf-8"))
        shelter_items = json.loads(gzip.decompress((root / "backend/public_data/shelters.json.gz").read_bytes()))["items"]
        water_items = [record for record in json.loads(gzip.decompress(
            (root / "backend/public_data/facilities.json.gz").read_bytes()))["items"] if record["kind"] == "water"]
        shelters = {record["id"]: record for record in shelter_items}
        waters = {record["id"]: record for record in water_items}
        seen = set()
        numerator = denominator = 0
        for district in index["features"]:
            props = district["properties"]
            access = props["water_access"]
            self.assertEqual(access["total_shelters"], props["counts"]["shelter"])
            self.assertLessEqual(access["nearby_shelters"], access["total_shelters"])
            bundle = json.loads((directory / "water-access" / f"{props['code']}.json").read_text(encoding="utf-8"))
            self.assertEqual(bundle["meta"]["radius_m"], 500)
            self.assertEqual(bundle["meta"]["distance_method"], "haversine")
            self.assertEqual(bundle["meta"]["district_code"], props["code"])
            self.assertEqual(bundle["meta"]["total_shelters"], access["total_shelters"])
            self.assertEqual(bundle["meta"]["nearby_shelters"], access["nearby_shelters"])
            self.assertEqual(len(bundle["features"]), access["nearby_shelters"])
            children = json.loads((directory / "dongs" / f"{props['code']}.json").read_text(encoding="utf-8"))["features"]
            child_counts = Counter(feature["properties"]["dong_code"] for feature in bundle["features"])
            self.assertEqual(sum(child["properties"]["water_access"]["nearby_shelters"] for child in children), access["nearby_shelters"])
            for child in children:
                cp = child["properties"]
                self.assertEqual(cp["water_access"]["total_shelters"], cp["counts"]["shelter"])
                self.assertEqual(cp["water_access"]["nearby_shelters"], child_counts[cp["code"]])
                self.assertLessEqual(cp["water_access"]["nearby_shelters"], cp["water_access"]["total_shelters"])
            for feature in bundle["features"]:
                point = feature["properties"]
                self.assertNotIn(point["id"], seen)
                seen.add(point["id"])
                self.assertEqual(point["district_code"], props["code"])
                self.assertIn(point["dong_code"], {child["properties"]["code"] for child in children})
                shelter, water = shelters[point["id"]], waters[point["nearest_water_id"]]
                self.assertEqual(feature["geometry"]["coordinates"], [shelter["location"]["longitude"], shelter["location"]["latitude"]])
                self.assertEqual(point["name"], shelter["name"])
                self.assertEqual(point["nearest_water_name"], water["name"])
                self.assertEqual(point["nearest_water_coordinates"], [water["location"]["longitude"], water["location"]["latitude"]])
                self.assertTrue(math.isfinite(point["water_distance_m"]))
                self.assertGreaterEqual(point["water_distance_m"], 0)
                self.assertLessEqual(point["water_distance_m"], 500)
                # Independent scalar formula checks serialized evidence, not just counts.
                lon1, lat1 = map(math.radians, feature["geometry"]["coordinates"])
                lon2, lat2 = map(math.radians, [water["location"]["longitude"], water["location"]["latitude"]])
                h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
                self.assertAlmostEqual(point["water_distance_m"], 2 * EARTH_RADIUS_M * math.asin(math.sqrt(h)), places=7)
            numerator += access["nearby_shelters"]
            denominator += access["total_shelters"]
        self.assertEqual(numerator, index["meta"]["water_access"]["nearby_shelters"])
        self.assertEqual(denominator, index["meta"]["water_access"]["total_shelters"])
        self.assertEqual(denominator, index["meta"]["totals"]["shelter"])
        report = json.loads((directory / "build-report.json").read_text(encoding="utf-8"))
        coordinates = lambda records: [[record["location"]["longitude"], record["location"]["latitude"]] for record in records]
        expected_matches = nearest_water_within_radius(coordinates(shelter_items), coordinates(water_items))
        excluded = set(report["unassigned_shelter_ids"])
        expected = {shelter["id"] for shelter, match in zip(shelter_items, expected_matches) if match is not None and shelter["id"] not in excluded}
        self.assertEqual(seen, expected)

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
