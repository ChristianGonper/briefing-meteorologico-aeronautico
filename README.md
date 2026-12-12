# AeroLab SkyBrief

**Aviation weather briefing web application for European airspace** — combining live METAR/TAF airport reports, runway wind-component analysis, and interactive historical Copernicus ERA5 synoptic maps & geodesic route vertical profiles.

> **Language:** English | [Español](README.es.md)
>
> **Academic context:** Developed by **Christian González Pérez** (*B.Sc. in Aerospace Engineering · AeroLab*) for the **VI Exposición-Concurso de Prototipos de la Escuela de Ingenierías Industrial, Informática y Aeroespacial (EIIIA)**, University of León (Academic Year 2026/2027).

![SkyBrief interactive synoptic map showing the 300 hPa jet stream during Storm Ciarán (2023-11-02 12:00 UTC) with wind vectors, geopotential contours, and the LEBL–LFPG vertical profile](docs/poster-skybrief/assets/captura-sinoptico.png)

---

## Overview

Aeronautical meteorology is normally consulted across separate products with different time references and spatial scales. **SkyBrief** brings continental synoptic fields, route-level vertical analysis, and airport-level observations into a single local web interface while keeping every datum traceable to its source, timestamp, and units:

- **Strict temporal separation:** Live METAR/TAF reports (current UTC time) are never mixed with historical ERA5 reanalysis episodes.
- **Offline-first historical analysis:** Coastlines (Natural Earth 1:110m), typography (Inter & IBM Plex Mono), and prepared ERA5 NetCDF4 grids run 100% locally without external map tiles or runtime downloads.
- **Transparent indicators:** Derived route indicators (Ellrod1 clear-air turbulence index, vertical wind shear, and icing potential) expose their exact formulas, thresholds, and limitations—and explicitly distinguish *missing data* from *no signal*.

### Key Features

1. **Route Summary (`Resumen`):** Side-by-side origin/destination live METAR & TAF decoded into plain language (with aviation breakdown and raw code), paired with a dated ERA5 route map and vertical pressure-altitude profile.
2. **European Airport Explorer & Detail (`Aeropuertos`):** Interactive map of **795 validated European airports** (searchable by ICAO code, city, name, or country), live/cached METAR & TAF decoding, and runway headwind/crosswind selection analysis.
3. **Interactive Synoptic Map (`Mapas`):** Hourly ERA5 fields over Europe (`27°N–75°N`, `30°W–48°E`, `0.25°` grid) across **23 pressure levels (`1000–200 hPa`)** and surface variables, with presets, wind vectors, isolines, point inspection, and a synchronized aircraft marker along the geodesic route.

### Application Gallery

| Route Summary (`Resumen`) | Airport Detail (`Aeropuertos`) |
| :---: | :---: |
| ![Route summary view with live METAR/TAF and historical LEBL–LFPG profile](docs/poster-skybrief/assets/captura-resumen.png) | ![Airport detail view for LFPG with decoded METAR, TAF, and runway selection](docs/poster-skybrief/assets/captura-detalle.png) |

---

## Competition Poster

Presented at the *VI Exposición-Concurso de Prototipos de la EIIIA (Universidad de León)*. You can also download the full vector PDF: [poster-skybrief.pdf](docs/poster-skybrief/poster-skybrief.pdf).

![SkyBrief competition poster — VI Exposición-Concurso de Prototipos de la EIIIA](docs/poster-skybrief/poster-preview.png)

---

## Running Locally

SkyBrief is a local full-stack application (not deployed to a public server). You can start it in two modes:

1. **Quick Start (~2 minutes):** Starts the full UI immediately with live METAR/TAF and the 795-airport catalog—no Copernicus account required.
2. **Full Resource Recovery:** Downloads and verifies the two historical Copernicus ERA5 episodes (~760 MB total) to enable synoptic maps, geodesic route calculations, vertical profiles, and the full integration test suite.

### Prerequisites

- **Python** `>= 3.12` and [**uv**](https://docs.astral.sh/uv/)
- **Node.js** `>= 20` and **npm**
- *(Optional, for ERA5 download only)* A free [Copernicus Climate Data Store (CDS)](https://cds.climate.copernicus.eu/) account

### 1. Quick Start (No ERA5 Download Required)

Clone the repository and open **two terminals** from the project root:

**Terminal 1 — FastAPI backend (port `8001`):**

```bash
uv sync
uv run uvicorn skybrief.main:app --host 127.0.0.1 --port 8001
```

**Terminal 2 — React + Vite frontend (port `5173`):**

```bash
npm --prefix client install
npm --prefix client run dev
```

Open `http://127.0.0.1:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:8001` by default (if you run the backend on a different port, set `SKYBRIEF_API_TARGET` before starting Vite).

#### What works with vs. without local ERA5 NetCDF files?

| Capability | Quick Start (Repo as cloned) | With ERA5 `.nc` Episodes Recovered |
| :--- | :---: | :---: |
| European explorer (795 airports & runways) | Yes | Yes |
| Live METAR/TAF decoding + local cache fallback | Yes *(requires internet)* | Yes *(requires internet)* |
| Runway wind-component analysis | Yes | Yes |
| Interactive ERA5 synoptic maps (24h × 23 levels) | No *(returns HTTP 409)* | Yes *(100% offline)* |
| Geodesic route, vertical profile & risk indicators | No *(returns HTTP 409)* | Yes *(100% offline)* |
| Full `pytest` suite (`22` tests) | `21/22` pass *(see Testing)* | `22/22` pass |

---

### 2. Recovering All Data Resources (ERA5 & OurAirports)

The ERA5 NetCDF4 files (`~338 MB` pressure levels + `~41 MB` surface per episode) are excluded from Git via `.gitignore`. However, their exact Copernicus CDS queries, dimensions, and SHA-256 checksums are versioned in `datos/episodios/<date>/manifiesto.json`, and dedicated CLI scripts are included to reproduce the exact dataset.

#### Step A — Configure Copernicus CDS credentials

1. Create a free account at [cds.climate.copernicus.eu](https://cds.climate.copernicus.eu/).
2. Log in and accept the **Licence to use Copernicus Products** on both dataset pages:
   - *ERA5 hourly data on pressure levels from 1940 to present* (`reanalysis-era5-pressure-levels`)
   - *ERA5 hourly data on single levels from 1940 to present* (`reanalysis-era5-single-levels`)
3. Create `~/.cdsapirc` with your personal API token from your CDS profile page:

```text
url: https://cds.climate.copernicus.eu/api
key: <YOUR-CDS-API-TOKEN>
```

> **Security note:** `.cdsapirc` is gitignored and never copied into the data bundle.

#### Step B — Download the two historical episodes

Install the optional preparation dependency (`cdsapi`) and download both 24-hour European episodes:

```bash
uv sync --extra preparacion

# Episode 1: Storm Ciarán / intense jet stream (2023-11-02)
uv run skybrief-era5 2023-11-02

# Episode 2: Contrast episode (2024-03-01)
uv run skybrief-era5 2024-03-01
```

Raw downloads are stored in `datos/brutos/<date>/` (and automatically unpacked/merged if CDS delivers a `.zip` archive). Copernicus queue times vary depending on server load.

#### Step C — Verify and publish the episodes

```bash
uv run skybrief-verificar
```

`skybrief-verificar` strictly validates:
- All 24 consecutive UTC hours (`00:00`–`23:00 UTC`) and all 23 pressure levels (`1000`–`200 hPa`),
- Spatial alignment between `niveles.nc` and `superficie.nc` (`27°N–75°N`, `30°W–48°E`, `0.25°`),
- Required variables (`u`, `v`, `z`, `t`, `r`, `clwc` and `u10`, `v10`, `sp`, `msl`, `t2m`, `tcc`, `tp`), units, and physical ranges,
- Geodesic containment with interpolation margin for the European airport catalog (including `LELN` and featured pairs).

Once verified, it copies the validated NetCDF files to `datos/episodios/<date>/`, updates each `manifiesto.json` with SHA-256 hashes, and publishes `datos/catalogo/catalogo.json`. Restart the backend to load the episodes.

#### Step D — Regenerating the OurAirports catalog *(optional)*

The validated 795-airport catalog is already committed in `datos/catalogo/candidatos.json` and `datos/catalogo/catalogo.json`. If you ever want to refresh the candidate snapshot directly from OurAirports:

```bash
uv run skybrief-catalogo
```

*(Note: Smaller pilot ERA5 NetCDF excerpts used during initial prototyping and indicator validation are also committed under `datos-piloto/era5/`.)*

---

## Architecture & Tech Stack

The browser never contacts Copernicus or Aviation Weather Center directly. FastAPI acts as the single local backend, serving binary float32 grids (base64-encoded little-endian) for client-side Canvas/SVG rendering and caching live METAR/TAF queries under `datos/cache/`.

```mermaid
flowchart LR
    UI["React + Vite Client (Canvas / SVG)"] <-->|"/api (HTTP / JSON + float32 b64)"| API["FastAPI Backend (skybrief)"]
    API -->|"Read-only"| ERA5["Local ERA5 NetCDF4 (datos/episodios)"]
    API -->|"Read-only"| CAT["OurAirports Catalog (datos/catalogo)"]
    API <-->|"Live fetch + fallback cache"| AWC["Aviation Weather Center API"]
    CLI["Preparation CLIs (skybrief-era5 / verificar / catalogo)"] -->|"Offline prep"| ERA5
    CLI -->|"Offline prep"| CAT
```

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, httpx |
| **Scientific & Geodesy** | NumPy, netCDF4, GeographicLib (WGS84), cdsapi *(optional prep)* |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| **Offline Cartography & Fonts** | Natural Earth 1:110m vector coastlines (bundled), Inter & IBM Plex Mono (OFL) |
| **Tooling & Testing** | uv, pytest, TypeScript (`tsc`), Oxlint |

---

## Aviation & Meteorological Methodology

- **Geodesic route & vertical profile:** Routes follow the WGS84 geodesic between origin and destination, sampled at `<= 5 km` intervals at a reference ground speed of `700 km/h`. Default cruise is `FL300` (configurable `FL200–FL360` in `1000 ft` steps), with `1800 ft/min` climb/descent rates (falling back to a triangular profile on short routes).
- **Vertical column & surface handling:** Pressure altitude is mapped onto ERA5 pressure levels using standard atmosphere pressure and ERA5 geopotential. Levels below modeled surface pressure (`sp`) are excluded; near-ground samples fall back to surface pressure (`u10`, `v10`, `t2m`) without extrapolating outside the grid.
- **Stepwise hourly fields:** Time is not interpolated between ERA5 hours; maps, profiles, and indicators switch cleanly at each UTC hour boundary.
- **Indicators & physical limits:**
  - **Ellrod1 (`D × S`, `s⁻²`):** Evaluated at `<= 500 hPa` as an ERA5 clear-air turbulence index—not an EDR measurement or PIREP. Jet-stream wind speed maxima are never labeled as turbulence.
  - **Vertical wind shear (`1000 × S`, `m/s/km`):** Evaluated during climb/descent at geopotential height `<= 5000 m`. Does not diagnose microbursts or runway-scale shear.
  - **Icing potential (`I = mT × (0.2·mRH + 0.8·mL) × mS`):** Uses temperature, relative humidity, and cloud liquid water content (`clwc`). Segments with modeled liquid water and `RH < 50%` between `-25 °C` and `0 °C` are flagged as non-evaluable rather than safe.
  - **Precipitation (`tp`):** Always labeled as the hourly accumulation ending at the displayed UTC validity time, not an instantaneous rate.

For full specifications and engineering rationale, see:
- [docs/spec.md](docs/spec.md) — Product specification and behavioral contract
- [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md) — Cartography, rendering, and data packaging decisions
- [datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md](datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md) — Indicator formulas and threshold validation

---

## Repository Structure & Verification

```text
briefing-meteorologico-aeronautico/
├── client/                  # React 19 + TypeScript + Vite frontend (Canvas/SVG maps & profiles)
├── src/
│   ├── skybrief/            # FastAPI service, METAR/TAF parser, geodesy, interpolation, indicators
│   └── preparacion/         # Offline CLIs: skybrief-catalogo, skybrief-era5, skybrief-verificar
├── datos/
│   ├── catalogo/            # Versioned European airport catalog (795 airports)
│   └── episodios/           # Episode manifests (manifiesto.json); .nc files live here locally
├── datos-piloto/            # Pilot ERA5 datasets, scripts, and indicator methodology notes
├── docs/                    # Specifications, technical decisions, and EIIIA competition poster
├── tests/                   # Backend unit, surface-layer, verification, and integration tests
└── pyproject.toml           # Python project metadata, dependencies, and CLI entry points
```

### Tests & Build Checks

```bash
# Install dev dependencies (pytest)
uv sync --extra dev

# Run the full test suite (requires ERA5 .nc files for the 1 real-data integration test)
uv run pytest

# Run all tests that do NOT require downloaded ERA5 .nc files (21 tests)
uv run pytest -k "not test_episodios_reales_concurso_y_cinco_pares"

# Frontend type-check, production build, and lint
npm --prefix client run build
npm --prefix client run lint
```

---

## Data Sources, Attribution & Disclaimer

- **Atmospheric reanalysis fields:** [Copernicus Climate Change Service (C3S)](https://cds.climate.copernicus.eu/) — ERA5 hourly data on pressure levels and single levels (*Licence to use Copernicus Products*).
- **Airports & runways:** [OurAirports](https://ourairports.com/) (Public Domain).
- **Live weather reports (METAR/TAF):** [Aviation Weather Center Data API](https://aviationweather.gov/data/api/).
- **Map coastlines:** [Natural Earth](https://www.naturalearthdata.com/) 1:110m (Public Domain).
- **Typography:** Inter and IBM Plex Mono (SIL Open Font License).

> **Non-operational disclaimer:** SkyBrief is an academic prototype built for educational and analytical exploration. Its routes are illustrative geodesics (not published airways or flight plans), and its indicators are **not** official aviation weather advisories, SIGMETs, or operational flight-planning tools.

---

## License

This project's source code is released under the [MIT License](LICENSE). Third-party datasets retain their respective licences and attributions listed above.
