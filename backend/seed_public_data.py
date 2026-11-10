"""Seed missing public datasets; explicitly replace one only when requested by the operator."""
import argparse

from app import db
from app.bootstrap import MODELS, load_bundle, seed_missing_datasets


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--replace", choices=MODELS,
        help="Replace the entire named dataset with bundled data, including its collection date.",
    )
    args = parser.parse_args()
    db.initialize()
    if args.replace:
        items, source, timestamp = load_bundle(args.replace)
        db.save_snapshot(args.replace, items, source, timestamp)
        print(f"Replaced {args.replace}: {len(items)} records, collected {timestamp.isoformat()}")
    else:
        print(f"Seeded missing datasets: {seed_missing_datasets()}")


if __name__ == "__main__":
    main()
