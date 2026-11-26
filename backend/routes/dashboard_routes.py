"""Dashboard analytics, disposal guide, and model evaluation endpoints."""

from flask import Blueprint, current_app, jsonify, request, send_file

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


@dashboard_bp.get("/dashboard")
def get_dashboard():
    db_manager = current_app.extensions["db_manager"]
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    stats = db_manager.get_dashboard_stats(start_date=start_date, end_date=end_date)
    return jsonify(stats)


@dashboard_bp.get("/disposal-guide")
def get_disposal_guide():
    rec_service = current_app.extensions["recommendation_service"]
    region = request.args.get("region") or rec_service.default_region
    return jsonify(
        {
            "region": region,
            "available_regions": rec_service.list_regions(),
            "categories": rec_service.get_all_guides(region=region),
        }
    )


@dashboard_bp.get("/evaluation")
def get_evaluation():
    eval_service = current_app.extensions["evaluation_service"]
    return jsonify(eval_service.get_evaluation_summary())


@dashboard_bp.get("/evaluation/export")
def export_evaluation_csv():
    eval_service = current_app.extensions["evaluation_service"]
    csv_path = eval_service.results_dir / "evaluation_comparison.csv"
    if not csv_path.is_file():
        return jsonify({"error": "Evaluation CSV not available yet."}), 404
    return send_file(
        csv_path,
        mimetype="text/csv",
        as_attachment=True,
        download_name="ecosort_model_comparison.csv",
    )


@dashboard_bp.get("/evaluation/plots/<filename>")
def get_evaluation_plot(filename: str):
    eval_service = current_app.extensions["evaluation_service"]
    plot_path = eval_service.get_plot_path(filename)
    if plot_path is None:
        return jsonify({"error": "Evaluation plot not found."}), 404
    return send_file(plot_path, mimetype="image/png")
