"""Database manager with MongoDB primary storage and automatic SQLite fallback."""

from __future__ import annotations

import json
import sqlite3
import threading
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from ml.config import CLASS_NAMES

try:
    from pymongo import MongoClient, DESCENDING, ASCENDING
    from pymongo.errors import PyMongoError
except ImportError:  # pragma: no cover
    MongoClient = None
    DESCENDING = -1
    ASCENDING = 1
    PyMongoError = Exception


class DatabaseManager:
    """Stores classification records and computes analytics from persisted rows."""

    def __init__(
        self,
        mongodb_uri: str,
        mongodb_db: str,
        sqlite_path: Path,
        force_sqlite: bool = False,
    ) -> None:
        self.mongodb_uri = mongodb_uri
        self.mongodb_db_name = mongodb_db
        self.sqlite_path = Path(sqlite_path)
        self._lock = threading.Lock()
        self.backend_type = "sqlite"
        self._mongo_client = None
        self._mongo_col = None

        if not force_sqlite and MongoClient is not None and mongodb_uri:
            try:
                client = MongoClient(mongodb_uri, serverSelectionTimeoutMS=1500)
                client.admin.command("ping")
                db = client[mongodb_db]
                self._mongo_client = client
                self._mongo_col = db["classifications"]
                self._mongo_col.create_index([("created_at", DESCENDING)])
                self._mongo_col.create_index([("predicted_category", ASCENDING)])
                self.backend_type = "mongodb"
            except Exception:
                self._mongo_client = None
                self._mongo_col = None
                self.backend_type = "sqlite"

        if self.backend_type == "sqlite":
            self._init_sqlite()

    def _init_sqlite(self) -> None:
        self.sqlite_path.parent.mkdir(parents=True, exist_ok=True)
        with self._lock:
            conn = sqlite3.connect(self.sqlite_path)
            try:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS classifications (
                        id TEXT PRIMARY KEY,
                        predicted_category TEXT NOT NULL,
                        confidence REAL NOT NULL,
                        all_scores_json TEXT NOT NULL,
                        model_id TEXT NOT NULL,
                        model_name TEXT NOT NULL,
                        simulated INTEGER NOT NULL DEFAULT 0,
                        recyclable INTEGER NOT NULL DEFAULT 1,
                        recommended_bin TEXT NOT NULL,
                        disposal_method TEXT NOT NULL,
                        preparation_steps_json TEXT NOT NULL,
                        environmental_info TEXT NOT NULL,
                        thumbnail_data_url TEXT,
                        filename TEXT,
                        inference_time_ms REAL,
                        created_at TEXT NOT NULL
                    )
                    """
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_classifications_created_at ON classifications(created_at DESC)"
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_classifications_category ON classifications(predicted_category)"
                )
                conn.commit()
            finally:
                conn.close()

    def _get_sqlite_conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.sqlite_path)
        conn.row_factory = sqlite3.Row
        return conn

    def status(self) -> dict[str, Any]:
        return {
            "backend": self.backend_type,
            "connected": True,
            "fallback_active": self.backend_type == "sqlite",
        }

    def save_classification(self, record: dict[str, Any]) -> dict[str, Any]:
        """Persist a classification event and return the stored record."""
        record_id = record.get("id") or str(uuid.uuid4())
        created_at = record.get("created_at") or datetime.now(timezone.utc).isoformat()

        doc = {
            "id": record_id,
            "predicted_category": record["predicted_category"],
            "confidence": float(record["confidence"]),
            "all_scores": record.get("all_scores", []),
            "model_id": record.get("model_id", "unknown"),
            "model_name": record.get("model_name", "Unknown"),
            "simulated": bool(record.get("simulated", False)),
            "recyclable": bool(record.get("recyclable", False)),
            "recommended_bin": record.get("recommended_bin", ""),
            "disposal_method": record.get("disposal_method", ""),
            "preparation_steps": record.get("preparation_steps", []),
            "environmental_info": record.get("environmental_info", ""),
            "thumbnail_data_url": record.get("thumbnail_data_url", ""),
            "filename": record.get("filename", "upload.jpg"),
            "inference_time_ms": record.get("inference_time_ms"),
            "created_at": created_at,
        }

        if self.backend_type == "mongodb" and self._mongo_col is not None:
            mongo_doc = {**doc, "_id": record_id}
            self._mongo_col.insert_one(mongo_doc)
            return doc

        with self._lock:
            conn = self._get_sqlite_conn()
            try:
                conn.execute(
                    """
                    INSERT INTO classifications (
                        id, predicted_category, confidence, all_scores_json,
                        model_id, model_name, simulated, recyclable,
                        recommended_bin, disposal_method, preparation_steps_json,
                        environmental_info, thumbnail_data_url, filename,
                        inference_time_ms, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        doc["id"],
                        doc["predicted_category"],
                        doc["confidence"],
                        json.dumps(doc["all_scores"]),
                        doc["model_id"],
                        doc["model_name"],
                        1 if doc["simulated"] else 0,
                        1 if doc["recyclable"] else 0,
                        doc["recommended_bin"],
                        doc["disposal_method"],
                        json.dumps(doc["preparation_steps"]),
                        doc["environmental_info"],
                        doc["thumbnail_data_url"],
                        doc["filename"],
                        doc["inference_time_ms"],
                        doc["created_at"],
                    ),
                )
                conn.commit()
            finally:
                conn.close()
        return doc

    @staticmethod
    def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "predicted_category": row["predicted_category"],
            "confidence": float(row["confidence"]),
            "all_scores": json.loads(row["all_scores_json"] or "[]"),
            "model_id": row["model_id"],
            "model_name": row["model_name"],
            "simulated": bool(row["simulated"]),
            "recyclable": bool(row["recyclable"]),
            "recommended_bin": row["recommended_bin"],
            "disposal_method": row["disposal_method"],
            "preparation_steps": json.loads(row["preparation_steps_json"] or "[]"),
            "environmental_info": row["environmental_info"],
            "thumbnail_data_url": row["thumbnail_data_url"] or "",
            "filename": row["filename"] or "image.jpg",
            "inference_time_ms": row["inference_time_ms"],
            "created_at": row["created_at"],
        }

    @staticmethod
    def _mongo_doc_to_dict(doc: dict[str, Any]) -> dict[str, Any]:
        clean = {k: v for k, v in doc.items() if k != "_id"}
        clean.setdefault("id", str(doc.get("_id", "")))
        return clean

    @staticmethod
    def _normalize_date_bounds(
        start_date: Optional[str], end_date: Optional[str]
    ) -> tuple[Optional[str], Optional[str]]:
        start_iso = f"{start_date.strip()}T00:00:00" if start_date and start_date.strip() else None
        end_iso = f"{end_date.strip()}T23:59:59.999999" if end_date and end_date.strip() else None
        return start_iso, end_iso

    def _fetch_filtered_records(
        self,
        category: Optional[str] = None,
        search: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        sort: str = "newest",
    ) -> list[dict[str, Any]]:
        start_iso, end_iso = self._normalize_date_bounds(start_date, end_date)
        sort_desc = sort != "oldest"

        if self.backend_type == "mongodb" and self._mongo_col is not None:
            query: dict[str, Any] = {}
            if category and category.lower() != "all":
                query["predicted_category"] = {"$regex": f"^{category}$", "$options": "i"}
            if search and search.strip():
                term = search.strip()
                query["$or"] = [
                    {"predicted_category": {"$regex": term, "$options": "i"}},
                    {"filename": {"$regex": term, "$options": "i"}},
                    {"disposal_method": {"$regex": term, "$options": "i"}},
                ]
            if start_iso or end_iso:
                date_filter: dict[str, str] = {}
                if start_iso:
                    date_filter["$gte"] = start_iso
                if end_iso:
                    date_filter["$lte"] = end_iso
                query["created_at"] = date_filter

            direction = DESCENDING if sort_desc else ASCENDING
            cursor = self._mongo_col.find(query).sort("created_at", direction)
            return [self._mongo_doc_to_dict(d) for d in cursor]

        clauses = []
        params: list[Any] = []
        if category and category.lower() != "all":
            clauses.append("LOWER(predicted_category) = LOWER(?)")
            params.append(category.strip())
        if search and search.strip():
            like_val = f"%{search.strip()}%"
            clauses.append(
                "(LOWER(predicted_category) LIKE LOWER(?) OR LOWER(filename) LIKE LOWER(?) OR LOWER(disposal_method) LIKE LOWER(?))"
            )
            params.extend([like_val, like_val, like_val])
        if start_iso:
            clauses.append("created_at >= ?")
            params.append(start_iso)
        if end_iso:
            clauses.append("created_at <= ?")
            params.append(end_iso)

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        order_sql = "ORDER BY created_at DESC" if sort_desc else "ORDER BY created_at ASC"

        with self._lock:
            conn = self._get_sqlite_conn()
            try:
                rows = conn.execute(
                    f"SELECT * FROM classifications {where_sql} {order_sql}",
                    params,
                ).fetchall()
                return [self._row_to_dict(r) for r in rows]
            finally:
                conn.close()

    def get_history(
        self,
        category: Optional[str] = None,
        search: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        sort: str = "newest",
        limit: int = 100,
        offset: int = 0,
    ) -> dict[str, Any]:
        records = self._fetch_filtered_records(
            category=category,
            search=search,
            start_date=start_date,
            end_date=end_date,
            sort=sort,
        )
        total = len(records)
        sliced = records[offset : offset + limit] if limit > 0 else records
        return {
            "items": sliced,
            "total": total,
            "limit": limit,
            "offset": offset,
        }

    def get_record_by_id(self, record_id: str) -> Optional[dict[str, Any]]:
        if self.backend_type == "mongodb" and self._mongo_col is not None:
            doc = self._mongo_col.find_one({"id": record_id})
            return self._mongo_doc_to_dict(doc) if doc else None

        with self._lock:
            conn = self._get_sqlite_conn()
            try:
                row = conn.execute(
                    "SELECT * FROM classifications WHERE id = ?", (record_id,)
                ).fetchone()
                return self._row_to_dict(row) if row else None
            finally:
                conn.close()

    def delete_record(self, record_id: str) -> bool:
        if self.backend_type == "mongodb" and self._mongo_col is not None:
            res = self._mongo_col.delete_one({"id": record_id})
            return res.deleted_count > 0

        with self._lock:
            conn = self._get_sqlite_conn()
            try:
                cur = conn.execute("DELETE FROM classifications WHERE id = ?", (record_id,))
                conn.commit()
                return cur.rowcount > 0
            finally:
                conn.close()

    def clear_history(self) -> int:
        if self.backend_type == "mongodb" and self._mongo_col is not None:
            res = self._mongo_col.delete_many({})
            return int(res.deleted_count)

        with self._lock:
            conn = self._get_sqlite_conn()
            try:
                cur = conn.execute("DELETE FROM classifications")
                conn.commit()
                return int(cur.rowcount)
            finally:
                conn.close()

    def get_dashboard_stats(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> dict[str, Any]:
        """Compute all dashboard metrics and chart series from persisted records."""
        records = self._fetch_filtered_records(
            start_date=start_date, end_date=end_date, sort="newest"
        )
        total = len(records)

        if total == 0:
            return {
                "total_classified": 0,
                "total_recyclable": 0,
                "total_non_recyclable": 0,
                "recyclable_rate": 0.0,
                "most_frequent_category": None,
                "average_confidence": 0.0,
                "category_distribution": [
                    {"category": c, "count": 0, "percentage": 0.0} for c in CLASS_NAMES
                ],
                "time_series": [],
                "recyclable_breakdown": [
                    {"name": "Recyclable", "value": 0},
                    {"name": "Residual / Trash", "value": 0},
                ],
                "category_stats": [
                    {
                        "category": c,
                        "count": 0,
                        "avg_confidence": 0.0,
                        "share_percent": 0.0,
                        "recyclable": c != "Trash",
                    }
                    for c in CLASS_NAMES
                ],
                "recent_activity": [],
                "environmental_impact": self._estimate_environmental_impact(Counter()),
            }

        cat_counts = Counter(r["predicted_category"] for r in records)
        total_recyclable = sum(1 for r in records if r.get("recyclable"))
        total_non_recyclable = total - total_recyclable
        avg_confidence = round(sum(float(r["confidence"]) for r in records) / total, 2)
        most_frequent = cat_counts.most_common(1)[0][0]

        cat_confidences: dict[str, list[float]] = defaultdict(list)
        daily_counts: dict[str, dict[str, int]] = defaultdict(
            lambda: {"total": 0, "recyclable": 0, "non_recyclable": 0}
        )

        for r in records:
            cat = r["predicted_category"]
            cat_confidences[cat].append(float(r["confidence"]))
            date_key = str(r["created_at"])[:10]
            daily_counts[date_key]["total"] += 1
            if r.get("recyclable"):
                daily_counts[date_key]["recyclable"] += 1
            else:
                daily_counts[date_key]["non_recyclable"] += 1

        category_distribution = []
        category_stats = []
        for cls in CLASS_NAMES:
            cnt = cat_counts.get(cls, 0)
            share = round((cnt / total) * 100.0, 1)
            confs = cat_confidences.get(cls, [])
            cls_avg_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
            category_distribution.append(
                {
                    "category": cls,
                    "count": cnt,
                    "percentage": share,
                }
            )
            category_stats.append(
                {
                    "category": cls,
                    "count": cnt,
                    "avg_confidence": cls_avg_conf,
                    "share_percent": share,
                    "recyclable": cls != "Trash",
                }
            )

        time_series = [
            {
                "date": day,
                "classifications": counts["total"],
                "recyclable": counts["recyclable"],
                "residual": counts["non_recyclable"],
            }
            for day, counts in sorted(daily_counts.items())
        ]

        recent_activity = [
            {
                "id": r["id"],
                "predicted_category": r["predicted_category"],
                "confidence": r["confidence"],
                "recyclable": r["recyclable"],
                "recommended_bin": r["recommended_bin"],
                "model_name": r["model_name"],
                "simulated": r["simulated"],
                "filename": r["filename"],
                "thumbnail_data_url": r["thumbnail_data_url"],
                "created_at": r["created_at"],
            }
            for r in records[:8]
        ]

        return {
            "total_classified": total,
            "total_recyclable": total_recyclable,
            "total_non_recyclable": total_non_recyclable,
            "recyclable_rate": round((total_recyclable / total) * 100.0, 1),
            "most_frequent_category": most_frequent,
            "average_confidence": avg_confidence,
            "category_distribution": category_distribution,
            "time_series": time_series,
            "recyclable_breakdown": [
                {"name": "Recyclable", "value": total_recyclable},
                {"name": "Residual / Trash", "value": total_non_recyclable},
            ],
            "category_stats": category_stats,
            "recent_activity": recent_activity,
            "environmental_impact": self._estimate_environmental_impact(cat_counts),
        }

    @staticmethod
    def _estimate_environmental_impact(cat_counts: Counter) -> dict[str, Any]:
        """Compute transparent per-item estimated mass & CO2e diversion for recyclable categories."""
        # Approximate single-item average weights (kg) & CO2e savings (kg CO2e/kg recycled, EPA WARM inspired)
        item_factors = {
            "Cardboard": {"kg_per_item": 0.18, "co2_per_kg": 2.4},
            "Glass": {"kg_per_item": 0.30, "co2_per_kg": 0.31},
            "Metal": {"kg_per_item": 0.03, "co2_per_kg": 8.9},
            "Paper": {"kg_per_item": 0.05, "co2_per_kg": 2.8},
            "Plastic": {"kg_per_item": 0.04, "co2_per_kg": 1.5},
        }
        est_kg = 0.0
        est_co2_kg = 0.0
        diverted_items = 0
        for cat, factor in item_factors.items():
            cnt = cat_counts.get(cat, 0)
            diverted_items += cnt
            mass = cnt * factor["kg_per_item"]
            est_kg += mass
            est_co2_kg += mass * factor["co2_per_kg"]

        return {
            "is_estimate": True,
            "diverted_items": diverted_items,
            "estimated_mass_kg": round(est_kg, 2),
            "estimated_co2e_saved_kg": round(est_co2_kg, 2),
            "methodology_note": (
                "Illustrative per-item estimates assuming standard single-item packaging weights "
                "and material recycling emission factors applied to actual database counts."
            ),
        }
