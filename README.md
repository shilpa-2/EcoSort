# EcoSort AI — Smart Waste Classification and Segregation System

**EcoSort AI** is a full-stack, research-oriented web application that combines Convolutional Neural Networks (**Custom CNN** and **MobileNetV2 Transfer Learning**), **Grad-CAM** explainable AI visualizations, a configurable **Smart Disposal Recommendation Engine**, and real-time analytics to classify municipal waste into six categories: **Cardboard, Glass, Metal, Paper, Plastic, and Trash**.

---

## Features

- **Waste Image Classification & Live Camera Capture**: Drag-and-drop or browse `JPG`, `JPEG`, `PNG`, and `WEBP` images (with client & server format/size validation), capture photos directly via the browser Camera API (`getUserMedia`), or use **Batch Multi-Image Queue** mode (up to 10 images at once) with JSON report export.
- **Real Deep Learning Inference & Confidence Thresholding**: Supports both **MobileNetV2 (Transfer Learning)** and a **4-block Custom CNN** built with TensorFlow/Keras, plus automatic low-confidence review warnings below 60%. If no trained model is present in `saved_models/`, the system transparently reports the missing configuration and offers an explicitly labeled **Simulated Demo Mode** preview.
- **Explainable AI (Grad-CAM)**: Computes real gradient-weighted class activation maps (`tf.GradientTape` + OpenCV `COLORMAP_JET`) displaying the original 224×224 image, heatmap, and adjustable opacity overlay.
- **Configurable Smart Disposal Recommendation Engine**: Maps predictions to recommended bin colors, recyclability status, preparation steps, environmental impacts, and selectable regional rules profiles (`Standard Municipal`, `Strict Single-Stream`, `Deposit-Return EU Style`).
- **Analytics Dashboard & Impact Estimator**: Interactive Recharts visualizations (category pie chart, category count bar chart, classification activity over time line chart, recyclable vs. residual donut chart), date-range filters, and illustrative landfill/CO2e diversion estimates computed from actual database records.
- **Classification History & Data Export**: Persisted records with thumbnails, confidence scores, search, category/date filters, sort order, detail modal, CSV/JSON export (`/api/history/export`), single-record deletion, and confirmed history clearing.
- **Model Evaluation & Comparison Module**: Benchmarks Custom CNN vs. MobileNetV2 on the same TrashNet test split (Accuracy, Precision, Recall, F1-score, Confusion Matrix heatmap, Training/Validation curves, inference latency, and model size) stored in `results/evaluation_summary.json`.
- **Database Persistence with Automatic Fallback**: Primary **MongoDB** storage with seamless automatic **SQLite** fallback (`backend/database/ecosort_history.db`) when MongoDB is unavailable.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS 4, React Router, Lucide React, Recharts
- **Backend**: Python 3.12, Flask 3.1, Flask-CORS, Gunicorn
- **Machine Learning**: TensorFlow 2.18 / Keras, MobileNetV2, OpenCV, NumPy, Pandas, Scikit-learn, Matplotlib, Seaborn
- **Database**: MongoDB (`pymongo`) with automatic SQLite (`sqlite3`) fallback

---

## System Architecture

```text
┌─────────────────────────────┐         REST (JSON / Multipart)         ┌────────────────────────────────┐
│   React + Vite Frontend     │ ──────────────────────────────────────► │        Flask REST API          │
│  - Landing / Classify / Cam │                                         │  - Image Validation (PIL)      │
│  - Grad-CAM Interactive UI  │ ◄────────────────────────────────────── │  - MLService (CNN/MobileNetV2) │
│  - Dashboard / History      │                                         │  - Grad-CAM (tf.GradientTape)  │
│  - Model Eval / Guide       │                                         │  - RecommendationService       │
└─────────────────────────────┘                                         └───────────────┬────────────────┘
                                                                                        │
                                              ┌─────────────────────────────────────────┴────────────────────────┐
                                              ▼                                                                  ▼
                           ┌────────────────────────────────────┐                             ┌──────────────────────────────────┐
                           │   MongoDB (Primary) / SQLite       │                             │  Saved Models & Results          │
                           │   (Automatic Fallback Persistence) │                             │  - saved_models/*.keras          │
                           └────────────────────────────────────┘                             │  - results/evaluation_summary    │
                                                                                              └──────────────────────────────────┘
```

---

## Folder Structure

```text
EcoSort/
├── frontend/
│   ├── src/
│   │   ├── components/         # Reusable UI, native <dialog> modals, Popover toasts, Grad-CAM panel
│   │   ├── constants/          # Waste category metadata
│   │   ├── hooks/              # Document title hook
│   │   ├── layouts/            # Responsive sidebar & mobile drawer layout
│   │   ├── pages/              # Landing, Classify, Dashboard, History, Models, Disposal Guide, About
│   │   ├── services/           # Fetch REST client
│   │   └── styles/             # Tailwind CSS & accessible top-layer rules
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── app.py                  # Flask application factory
│   ├── config.py               # Environment variable configuration
│   ├── routes/                 # Blueprints: health, classify, history, dashboard/evaluation
│   ├── services/               # MLService, RecommendationService, EvaluationService
│   ├── database/               # DatabaseManager (MongoDB + SQLite fallback)
│   ├── utils/                  # Image validation & thumbnail generation
│   ├── tests/                  # Pytest API & ML pipeline test suite
│   └── requirements.txt
├── ml/
│   ├── config.py               # Class names, image shape, model registry
│   ├── dataset/                # TrashNet download & structure verification
│   ├── preprocessing/          # Validation, cleaning, 224x224 resizing, stratified splits
│   ├── training/               # Custom CNN & MobileNetV2 training scripts
│   ├── evaluation/             # Shared test-set evaluation, plots & JSON/CSV export
│   ├── prediction/             # Thread-safe Keras predictor
│   └── gradcam/                # Grad-CAM saliency computation
├── saved_models/               # Trained .keras model weights
├── results/                    # Measured evaluation JSON/CSV & plots
├── .env.example
└── README.md
```

---

## Environment Variable Configuration

Copy `.env.example` to `.env` in the repository root (and optionally `frontend/.env.example` to `frontend/.env`):

```ini
# Backend
FLASK_ENV=development
FLASK_DEBUG=true
PORT=5001
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=ecosort_ai
SQLITE_DB_PATH=backend/database/ecosort_history.db
MAX_UPLOAD_SIZE_MB=10
SAVED_MODELS_DIR=saved_models
RESULTS_DIR=results
DEFAULT_MODEL=mobilenetv2
DISPOSAL_RULES_REGION=default

# Frontend
VITE_API_BASE_URL=http://localhost:5001/api
```

---

## Dataset Setup & Model Training (TrashNet)

1. **Download and verify the TrashNet dataset**:
   ```bash
   python -m ml.dataset.download_trashnet
   ```
   *(Or manually place the 6 folders `cardboard`, `glass`, `metal`, `paper`, `plastic`, `trash` under `ml/dataset/trashnet/` and run `python -m ml.dataset.download_trashnet --verify-only`.)*

2. **Preprocess, clean invalid images, and create stratified 70/15/15 splits**:
   ```bash
   python -m ml.preprocessing.preprocess
   ```

3. **Train Custom CNN**:
   ```bash
   python -m ml.training.train_cnn --epochs 40
   ```
   Saves `saved_models/custom_cnn_waste.keras` and `results/custom_cnn_history.json`.

4. **Train MobileNetV2 (Transfer Learning + Fine-Tuning)**:
   ```bash
   python -m ml.training.train_mobilenetv2 --warmup-epochs 12 --fine-tune-epochs 20
   ```
   Saves `saved_models/mobilenetv2_waste.keras` and `results/mobilenetv2_history.json`.

5. **Evaluate Both Models on the Shared Test Split**:
   ```bash
   python -m ml.evaluation.evaluate_models
   ```
   Generates `results/evaluation_summary.json`, `results/evaluation_comparison.csv`, confusion matrix PNGs, and training curve PNGs. These measured metrics automatically populate the **Model Comparison** page.

---

## Running the Application

### macOS / Linux

**1. Start the Backend (Flask)**
```bash
cd EcoSort
python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
python backend/app.py
```
Backend API runs at `http://localhost:5001`.

**2. Start the Frontend (Vite + React)** *(in a second terminal)*
```bash
cd EcoSort/frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### Windows (PowerShell)

**1. Start the Backend (Flask)**
```powershell
cd EcoSort
python -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python backend\app.py
```

**2. Start the Frontend (Vite + React)** *(in a second terminal)*
```powershell
cd EcoSort\frontend
npm install
npm run dev
```

---

## Running Automated Tests

```bash
source backend/venv/bin/activate
pytest -v backend/tests/test_api_and_ml.py
```

---

## REST API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check backend readiness, active DB (`mongodb` or `sqlite`), and model availability |
| `GET` | `/api/model-info` | List supported architectures, file availability, and setup instructions |
| `POST` | `/api/classify` | Classify multipart `image` (`jpg/jpeg/png/webp`), compute Grad-CAM, return disposal advice, and save to DB |
| `POST` | `/api/gradcam` | Compute standalone Grad-CAM heatmap & overlay (`alpha`, `class_index`, `model_id`) |
| `GET` | `/api/history` | List persisted records with `category`, `search`, `start_date`, `end_date`, `sort` |
| `GET` | `/api/history/<id>` | Retrieve full details of a single classification record |
| `DELETE` | `/api/history/<id>` | Delete a single classification record |
| `DELETE` | `/api/history` | Clear all persisted classification records |
| `GET` | `/api/dashboard` | Return real DB-computed KPIs, category distribution, time series, and recyclable breakdown |
| `GET` | `/api/disposal-guide` | Return configurable 6-category smart disposal guide |
| `GET` | `/api/evaluation` | Return measured model comparison metrics from `results/evaluation_summary.json` |
| `GET` | `/api/evaluation/plots/<filename>` | Serve generated confusion matrix or training curve PNG plots |

---

## Screenshots

*(After launching the application locally, you can capture screenshots of each route for your research paper:)*
- **Landing Page (`/`)**: Hero illustration, workflow cards, 6 waste categories, live telemetry vs. architecture specs.
- **Classify Waste (`/classify`)**: Upload/camera capture, confidence distribution chart, disposal guidance, and 3-panel Grad-CAM saliency maps.
- **Analytics Dashboard (`/dashboard`)**: Recharts category pie/bar charts, activity line chart, and recyclable breakdown.
- **Model Comparison (`/models`)**: Custom CNN vs. MobileNetV2 accuracy, macro F1, inference latency, and confusion matrices.

---

## Limitations & Future Enhancements

- **Single-Item Framing**: The TrashNet classifier assumes one primary waste item per image; cluttered multi-object scenes can reduce confidence.
- **Regional Recycling Variance**: Curbside acceptance varies by municipality (e.g., #3–#7 plastics, broken glass handling); disposal guidance is configurable via `DISPOSAL_RULES_REGION`.
- **Future Work**: Multi-object YOLO waste detection, postal-code municipal recycling APIs, TFLite/ONNX edge deployment on smart bins, and expanded e-waste/organic classes.
