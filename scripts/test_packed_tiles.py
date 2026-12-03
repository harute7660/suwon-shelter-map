import gzip
from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from packed_tiles import pack, tile_key
from serve_mobile import TileReader


class PackedTilesTest(unittest.TestCase):
    def test_xyz_converts_from_tms_and_indexes_sparse_compressed_records(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "fixture.mbtiles"
            with closing(sqlite3.connect(source)) as db, db:
                db.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
                db.executemany("INSERT INTO metadata VALUES (?, ?)", [("format","pbf"), ("minzoom","0"), ("maxzoom","14")])
                db.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
                db.executemany("INSERT INTO tiles VALUES (?, ?, ?, ?)", [
                    (14, 13975, 8000, gzip.compress(b"highest")),
                    (0, 0, 0, b"world"), (2, 2, 3, b"north"), (2, 2, 0, gzip.compress(b"south")),
                ])
            pack(source, root / "out")
            reader = TileReader(root / "out")
            self.assertEqual(reader.get(2, 2, 0), b"north")
            self.assertEqual(reader.get(2, 2, 3), b"south")
            self.assertEqual(reader.get(2, 2, 2), b"")
            self.assertEqual(reader.get(0, 0, 0), b"world")
            self.assertEqual(reader.get(14, 13975, 16383-8000), b"highest")
            with self.assertRaises(ValueError):
                tile_key(14, 16384, 0)


if __name__ == "__main__":
    unittest.main()
