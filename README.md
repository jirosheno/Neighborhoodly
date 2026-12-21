
<div align="center">

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Leaflet](https://img.shields.io/badge/Leaflet-Maps-199900?style=for-the-badge&logo=leaflet&logoColor=white)

<br>

<img src="Frontend/assets/logo.png" alt="Neighborhoodly Logo" width="380">

# Neighborhoodly

### Discover. Explore. Connect.

*A community-focused platform for exploring Ankara neighborhoods, discovering local facilities, visualizing neighborhood information, and connecting with the community.*

<br>

[Features](#-features) · [Installation](#-getting-started) · [Demo Accounts](#-demo-accounts) · [Documentation](#-documentation)

</div>

---

## 🌍 About the Project

**Neighborhoodly** is a university project designed to make exploring Ankara neighborhoods more accessible and interactive.

Built with **FastAPI, SQLAlchemy, SQLite, HTML, CSS, and Vanilla JavaScript**, the platform combines neighborhood information, interactive maps, community discussions, and resident feedback in one responsive application.

The goal is to provide an intuitive environment where users can explore neighborhood characteristics, discover nearby facilities, and participate in community discussions.

> **📌 Data Transparency**
>
> Ankara place names and approximate center coordinates provide geographic context. Seeded accounts, scores, complaints, facility listings, and discussions are illustrative project records, not official measurements or real resident submissions.

---

## ✨ Features

### 🏙️ Neighborhood Exploration
- 15 Ankara neighborhood records.
- Six-dimension weighted illustrative neighborhood scores.
- Searchable and filterable neighborhood cards.
- Detailed neighborhood information panels.
- Live database counts and facility information.

### 🗺️ Interactive Maps
- Leaflet-powered interactive map.
- Neighborhood location markers.
- Data-driven red heat layer.
- Heat layer filtering using public reports or geocoded facilities.
- OpenStreetMap attribution.

### 👥 Authentication & User Management
- User registration, login, and logout.
- Signed cookie-based sessions.
- Password hashing and CSRF protection.
- Role-based access controls.
- Profile privacy settings.
- Image upload validation.

### 📢 Community & Complaints
- Private complaint submission and status tracking.
- Supervisor and administrator complaint workflows.
- User activation and community moderation.
- Public community cards and individual post pages.
- Neighborhood, topic, and search filters.
- Posts with image attachments.
- Comments, replies, likes, and notifications.

### 🤖 Neighborhoodly Assistant
- Rule-based assistant powered by SQLite data.
- Private saved conversations for authenticated users.
- Temporary visitor conversations.
- English and Turkish answer support.

### 📊 Data Visualization & Documents
- Matplotlib-generated SVG quality comparison chart.
- Light and dark chart styling.
- CSS chart animations.
- Automatically generated community-rules PDF.

### 🎨 User Experience
- Responsive shared frontend.
- English and Turkish interface.
- Persistent one-click language switching.
- Ankara photo carousel with image credits.
- Lucide icons.
- Persistent light/dark theme.
- Notifications and integrated assistant chat.

---

## 🛠️ Technology Stack

<div align="center">

| Layer | Technologies |
|:---|:---|
| Backend | Python, FastAPI |
| ORM | SQLAlchemy |
| Database | SQLite |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Maps | Leaflet, OpenStreetMap |
| Visualization | Matplotlib, SVG |
| Icons | Lucide |
| Testing | Pytest |
| Documents | PDF generation |

</div>

---

## 🚀 Getting Started

### Requirements

- Python 3.11 or newer.
- Windows (for the automated startup script).
- Internet connection for external map tiles, fonts, photos, and map libraries.

### ⚡ Quick Start (Windows)

1. Clone or download the repository.
2. Open PowerShell in the project root.
3. Execute:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

The startup script automatically:

- Creates a Python virtual environment (`.venv`).
- Installs the required dependencies.
- Starts the API and frontend.
- Opens the application in your browser.

### 🌐 Access the Application

| Service | Address |
|:---|:---|
| Frontend | http://127.0.0.1:5500 |
| Backend API | http://127.0.0.1:8000 |
| Interactive API Docs | http://127.0.0.1:8000/docs |

### 🔧 Manual Setup

If you prefer starting the services manually:

**1. Create and activate the virtual environment**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**2. Install dependencies**

```powershell
pip install -r requirements.txt
```

**3. Start the backend**

```powershell
cd Backend\neighborhoodly_api
python run.py
```

**4. Start the frontend**

Open a second terminal from the repository root:

```powershell
python -m http.server 5500 --directory Frontend
```

---

## 🧪 Running Tests

Install the development dependencies:

```powershell
pip install -r Backend\neighborhoodly_api\requirements-dev.txt
```

Run the automated API tests:

```powershell
python -m pytest Backend\neighborhoodly_api\tests -q
```

---

## 🔐 Demo Accounts

The application includes seeded demonstration accounts for local testing.

| Role | Username | Password |
|:---|:---|:---|
| Administrator | `admin` | `NeighborhoodlyDemo1!` |
| Supervisor | `supervisor` | `NeighborhoodlyDemo1!` |
| Resident | `resident` | `NeighborhoodlyDemo1!` |

Four additional demonstration residents (`resident2` through `resident5`) use the same local-only demo password.

> ⚠️ **Security Notice:** These are intentionally shared demonstration credentials. Never reuse them outside a local class demonstration or deploy them as production credentials.

New registrations automatically receive the Resident role.

Use the **Sign In** button to access a seeded demonstration account.

The application uses session cookies for local development.

---

## 🗄️ Database

Neighborhoodly uses SQLite for persistent local data storage.

The database is automatically created and seeded at:

```text
Database/neighborhoodly.db
```

Seed initialization is idempotent, meaning it adds missing neighborhood records to existing databases without resetting existing accounts or reports.

**Resetting local data:**

1. Stop the backend server.
2. Remove `Database/neighborhoodly.db`.
3. Restart the API.

The database will be recreated and seeded automatically.

---

## ⚙️ Current Limitations & Implementation Notes

- The required `Frontend/pages/*.html` entry points route into the shared application sections.
- Neighborhood scores and seeded accounts, reports, facilities, and posts are illustrative records.
- Geographic names are checked against municipal sources, while map center coordinates are approximate.
- The heat layer uses actual geocoded records in the current database. Seeded facility locations are illustrative.
- Resident complaint locations remain private unless explicitly marked public.
- The assistant uses deterministic Python rules rather than an LLM. Its rule logic remains unchanged, and displayed answers support English and Turkish.
- The original first-visit introduction and assistant appearance are retained.
- Map libraries, fonts, photos, and map tiles require an internet connection.
- The language preference is stored in `localStorage` under `neighborhoodly-language` (`en` or `tr`).
- The API address is configured through the `api-base` URL in `Frontend/index.html`.
- No additional npm dependency is required.

---

<div align="center">

### 🏘️ Neighborhoodly

**Making neighborhood information more accessible, one community at a time.**

<br>

</div>
