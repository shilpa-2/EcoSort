"""Classification history management and export endpoints."""

import csv
import io
import json
from flask import Blueprint, Response, current_app, jsonify, request

history_bp = Blueprint("history", __name__, url_prefix="/api")


@history_bp.get("/history")
def list_history():
    db_manager = current_app.extensions["db_manager"]
    category = request.args.get("category")
    search = request.args.get("search")
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    sort = request.args.get("sort", "newest")

    try:
        limit = min(max(int(request.args.get("limit", 100)), 1), 500)
        offset = max(int(request.args.get("offset", 0)), 0)
    except ValueError:
        return jsonify({"error": "Invalid pagination parameters."}), 400

    data = db_manager.get_history(
        category=category,
        search=search,
        start_date=start_date,
        end_date=end_date,
        sort=sort,
        limit=limit,
        offset=offset,
    )
    return jsonify(data)


@history_bp.get("/history/export")
def export_history():
    db_manager = current_app.extensions["db_manager"]
    fmt = request.args.get("format", "csv").lower()
    category = request.args.get("category")
    search = request.args.get("search")
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    sort = request.args.get("sort", "newest")

    data = db_manager.get_history(
        category=category,
        search=search,
        start_date=start_date,
        end_date=end_date,
        sort=sort,
        limit=0,
    )
    items = data.get("items", [])

    if fmt == "json":
        export_items = [
            {k: v for k, v in rec.items() if k != "thumbnail_data_url"}
            for rec in items
        ]
        return Response(
            json.dumps(export_items, indent=2),
            mimetype="application/json",
            headers={
                "Content-Disposition": 'attachment; filename="ecosort_history.json"'
            },
        )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "created_at",
            "filename",
            "predicted_category",
            "confidence",
            "recyclable",
            "recommended_bin",
            "disposal_method",
            "model_name",
            "simulated",
            "inference_time_ms",
        ]
    )
    for rec in items:
        writer.writerow(
            [
                rec.get("id"),
                rec.get("created_at"),
                rec.get("filename"),
                rec.get("predicted_category"),
                rec.get("confidence"),
                rec.get("recyclable"),
                rec.get("recommended_bin"),
                rec.get("disposal_method"),
                rec.get("model_name"),
                rec.get("simulated"),
                rec.get("inference_time_ms"),
            ]
        )

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="ecosort_history.csv"'},
    )


@history_bp.get("/history/<record_id>")
def get_history_record(record_id: str):
    db_manager = current_app.extensions["db_manager"]
    record = db_manager.get_record_by_id(record_id)
    if not record:
        return jsonify({"error": "Classification record not found."}), 404
    return jsonify(record)


@history_bp.delete("/history/<record_id>")
def delete_history_record(record_id: str):
    db_manager = current_app.extensions["db_manager"]
    deleted = db_manager.delete_record(record_id)
    if not deleted:
        return jsonify({"error": "Classification record not found."}), 404
    return jsonify({"deleted": True, "id": record_id})


@history_bp.delete("/history")
def clear_all_history():
    db_manager = current_app.extensions["db_manager"]
    count = db_manager.clear_history()
    return jsonify({"cleared": True, "deleted_count": count})
