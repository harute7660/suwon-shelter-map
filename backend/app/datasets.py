from app import db
from app.common import Dataset, Metadata


def read_dataset(kind, model):
    row = db.get_snapshot(kind)
    if row is None:
        return Dataset[model](
            meta=Metadata(
                status="not_loaded",
                message="실제 데이터를 아직 연결하지 않았습니다. 시설이 없다는 뜻이 아닙니다.",
            ),
            items=[],
        )
    return Dataset[model](
        meta=Metadata(
            status="ready",
            source_url=row["source_url"],
            fetched_at=row["fetched_at"],
            message="수집 시각 기준 데이터입니다. 현재 현장 상황과 다를 수 있습니다.",
        ),
        items=row["items"],
    )
