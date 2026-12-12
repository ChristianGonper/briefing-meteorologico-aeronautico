# AeroLab SkyBrief

**Aplicación web de briefing meteorológico aeronáutico para el espacio aéreo europeo** — combina partes METAR/TAF actuales, análisis de componentes de viento en pista, mapas sinópticos interactivos de reanálisis Copernicus ERA5 y perfiles verticales sobre rutas geodésicas.

> **Idioma:** [English](README.md) | Español
>
> **Contexto académico:** Desarrollado por **Christian González Pérez** (*Grado en Ingeniería Aeroespacial · AeroLab*) para la **VI Exposición-Concurso de Prototipos de la Escuela de Ingenierías Industrial, Informática y Aeroespacial (EIIIA)**, Universidad de León (Curso 2026/2027).

![Mapa sinóptico interactivo de SkyBrief mostrando la corriente en chorro a 300 hPa durante la borrasca Ciarán (2023-11-02 12:00 UTC) con vectores de viento, isolíneas de geopotencial y perfil vertical LEBL–LFPG](docs/poster-skybrief/assets/captura-sinoptico.png)

---

## Descripción general

La meteorología aeronáutica suele consultarse en productos separados con referencias temporales y escalas espaciales distintas. **SkyBrief** reúne los campos sinópticos continentales, el análisis vertical en ruta y las observaciones aeroportuarias en una única interfaz web local, manteniendo cada dato trazable a su fuente, hora y unidad:

- **Separación temporal estricta:** Los partes actuales METAR/TAF (hora UTC en vivo) nunca se mezclan con los episodios históricos de reanálisis ERA5.
- **Análisis histórico sin conexión:** La cartografía base (Natural Earth 1:110m), la tipografía (Inter e IBM Plex Mono) y las mallas ERA5 NetCDF4 preparadas funcionan 100 % en local, sin teselas remotas ni descargas durante la consulta.
- **Indicadores transparentes:** Los indicadores derivados a lo largo de la ruta (turbulencia en aire claro Ellrod1, cizalladura vertical y potencial de engelamiento) exponen sus fórmulas, umbrales y límites, y distinguen explícitamente una *ausencia de datos* de una *evaluación sin señal*.

### Funcionalidades principales

1. **Resumen de ruta (`Resumen`):** Partes METAR y TAF en vivo de origen y destino traducidos a lectura sencilla (con acceso al desglose aeronáutico y al código original), junto con el mapa y perfil vertical de presión-altitud sobre un episodio ERA5 fechado.
2. **Explorador y detalle de aeropuertos (`Aeropuertos`):** Mapa interactivo de **795 aeropuertos europeos validados** (con búsqueda por código OACI, ciudad, nombre o país), decodificación METAR/TAF con respaldo en caché local y cálculo de componentes de viento en pista.
3. **Mapa sinóptico interactivo (`Mapas`):** Campos horarios ERA5 sobre Europa (`27°N–75°N`, `30°W–48°E`, malla de `0,25°`) en **23 niveles de presión (`1000–200 hPa`)** y variables de superficie, con preajustes, vectores de viento, isolíneas, inspección por celda y marcador de avión sincronizado con el perfil vertical.

### Galería de la aplicación

| Resumen de ruta (`Resumen`) | Detalle aeroportuario (`Aeropuertos`) |
| :---: | :---: |
| ![Vista de resumen con METAR/TAF actuales y perfil histórico LEBL–LFPG](docs/poster-skybrief/assets/captura-resumen.png) | ![Ficha detallada de LFPG con METAR, TAF y selección de pista](docs/poster-skybrief/assets/captura-detalle.png) |

---

## Póster del concurso

Presentado en la *VI Exposición-Concurso de Prototipos de la EIIIA (Universidad de León)*. También puedes descargar el PDF vectorial completo: [poster-skybrief.pdf](docs/poster-skybrief/poster-skybrief.pdf).

![Póster del concurso de SkyBrief — VI Exposición-Concurso de Prototipos de la EIIIA](docs/poster-skybrief/poster-preview.png)

---

## Arranque en local

SkyBrief es una aplicación full-stack de ejecución local (no está desplegada en un servidor público). Puedes levantarla en dos niveles:

1. **Arranque rápido (~2 minutos):** Levanta la aplicación completa al instante con partes METAR/TAF en vivo y el catálogo de 795 aeropuertos, sin necesidad de cuenta en Copernicus.
2. **Recuperación completa de recursos:** Descarga y verifica los dos episodios históricos de Copernicus ERA5 (~760 MB en total) para habilitar los mapas sinópticos, el cálculo de rutas geodésicas, el perfil vertical y la batería completa de tests.

### Requisitos previos

- **Python** `>= 3.12` y [**uv**](https://docs.astral.sh/uv/)
- **Node.js** `>= 20` y **npm**
- *(Opcional, solo para descargar ERA5)* Cuenta gratuita en [Copernicus Climate Data Store (CDS)](https://cds.climate.copernicus.eu/)

### 1. Arranque rápido (sin descargar ERA5)

Clona el repositorio y abre **dos terminales** desde la carpeta raíz:

**Terminal 1 — Backend FastAPI (puerto `8001`):**

```bash
uv sync
uv run uvicorn skybrief.main:app --host 127.0.0.1 --port 8001
```

**Terminal 2 — Frontend React + Vite (puerto `5173`):**

```bash
npm --prefix client install
npm --prefix client run dev
```

Abre `http://127.0.0.1:5173` en el navegador. Vite redirige las llamadas `/api` a `http://127.0.0.1:8001` por defecto (si arrancas el servicio en otro puerto, define `SKYBRIEF_API_TARGET` antes de lanzar Vite).

#### ¿Qué funciona con y sin los archivos NetCDF de ERA5 en local?

| Funcionalidad | Arranque rápido (repo tal cual) | Con episodios ERA5 `.nc` recuperados |
| :--- | :---: | :---: |
| Explorador europeo (795 aeropuertos y pistas) | Sí | Sí |
| Decodificación METAR/TAF en vivo + caché local | Sí *(requiere red)* | Sí *(requiere red)* |
| Análisis de componentes de viento en pista | Sí | Sí |
| Mapas sinópticos ERA5 interactivos (24 h × 23 niveles) | No *(devuelve HTTP 409)* | Sí *(100 % sin red)* |
| Ruta geodésica, perfil vertical e indicadores de riesgo | No *(devuelve HTTP 409)* | Sí *(100 % sin red)* |
| Suite completa de `pytest` (`22` tests) | `21/22` pasan *(ver Tests)* | `22/22` pasan |

---

### 2. Recuperación completa de datos (ERA5 y OurAirports)

Los archivos NetCDF4 de ERA5 (`~338 MB` de niveles de presión + `~41 MB` de superficie por episodio) no se versionan en Git por tamaño (`.gitignore`). No obstante, sus consultas exactas a Copernicus CDS, dimensiones y sumas SHA-256 están versionadas en `datos/episodios/<fecha>/manifiesto.json`, y el repositorio incluye comandos CLI dedicados para reproducir el paquete completo.

#### Paso A — Configurar credenciales de Copernicus CDS

1. Crea una cuenta gratuita en [cds.climate.copernicus.eu](https://cds.climate.copernicus.eu/).
2. Inicia sesión y acepta la **Licence to use Copernicus Products** en las páginas de ambos conjuntos de datos:
   - *ERA5 hourly data on pressure levels from 1940 to present* (`reanalysis-era5-pressure-levels`)
   - *ERA5 hourly data on single levels from 1940 to present* (`reanalysis-era5-single-levels`)
3. Crea el archivo `~/.cdsapirc` con tu token personal de la página de perfil de CDS:

```text
url: https://cds.climate.copernicus.eu/api
key: <TU-TOKEN-DE-CDS-API>
```

> **Nota de seguridad:** `.cdsapirc` está excluido en `.gitignore` y nunca se copia al paquete de datos.

#### Paso B — Descargar los dos episodios históricos

Instala la dependencia opcional de preparación (`cdsapi`) y descarga ambas jornadas europeas de 24 horas:

```bash
uv sync --extra preparacion

# Episodio 1: Borrasca Ciarán / chorro intenso (2023-11-02)
uv run skybrief-era5 2023-11-02

# Episodio 2: Episodio de contraste (2024-03-01)
uv run skybrief-era5 2024-03-01
```

Las descargas en bruto se guardan en `datos/brutos/<fecha>/` (y se desempaquetan/combinan automáticamente si CDS entrega un archivo `.zip`). El tiempo en cola de Copernicus depende de la carga del servidor.

#### Paso C — Verificar y publicar los episodios

```bash
uv run skybrief-verificar
```

`skybrief-verificar` comprueba de forma estricta:
- Las 24 horas consecutivas UTC (`00:00`–`23:00 UTC`) y los 23 niveles de presión (`1000`–`200 hPa`),
- La correspondencia espacial exacta entre `niveles.nc` y `superficie.nc` (`27°N–75°N`, `30°W–48°E`, `0,25°`),
- Las variables exigidas (`u`, `v`, `z`, `t`, `r`, `clwc` y `u10`, `v10`, `sp`, `msl`, `t2m`, `tcc`, `tp`), sus unidades y rangos físicos,
- Que todos los aeropuertos y sus geodésicas quepan en el dominio con margen de interpolación (incluyendo `LELN` y los pares destacados).

Si la verificación pasa, copia los NetCDF validados a `datos/episodios/<fecha>/`, actualiza cada `manifiesto.json` con los hashes SHA-256 y publica `datos/catalogo/catalogo.json`. Reinicia el backend para cargar los episodios.

#### Paso D — Regenerar el catálogo de OurAirports *(opcional)*

El catálogo validado de 795 aeropuertos ya está incluido en `datos/catalogo/candidatos.json` y `datos/catalogo/catalogo.json`. Si deseas regenerar la instantánea candidata directamente desde OurAirports:

```bash
uv run skybrief-catalogo
```

*(Nota: En `datos-piloto/era5/` también se versionan recortes piloto más pequeños utilizados durante la fase inicial de investigación y validación de indicadores.)*

---

## Arquitectura y stack tecnológico

El navegador nunca consulta directamente a Copernicus ni a Aviation Weather Center. FastAPI actúa como único servicio local, enviando mallas binarias `float32` (codificadas en base64 little-endian) para el renderizado en Canvas/SVG del cliente y cacheando las consultas METAR/TAF en `datos/cache/`.

```mermaid
flowchart LR
    UI["Cliente React + Vite (Canvas / SVG)"] <-->|"/api (HTTP / JSON + float32 b64)"| API["Backend FastAPI (skybrief)"]
    API -->|"Solo lectura"| ERA5["ERA5 NetCDF4 locales (datos/episodios)"]
    API -->|"Solo lectura"| CAT["Catálogo OurAirports (datos/catalogo)"]
    API <-->|"Consulta en vivo + caché"| AWC["Aviation Weather Center API"]
    CLI["CLIs de preparación (skybrief-era5 / verificar / catalogo)"] -->|"Preparación offline"| ERA5
    CLI -->|"Preparación offline"| CAT
```

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, httpx |
| **Cálculo científico y geodesia** | NumPy, netCDF4, GeographicLib (WGS84), cdsapi *(preparación opcional)* |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| **Cartografía y tipografía offline** | Costas vectoriales Natural Earth 1:110m (empaquetadas), Inter e IBM Plex Mono (OFL) |
| **Herramientas y verificación** | uv, pytest, TypeScript (`tsc`), Oxlint |

---

## Metodología aeronáutica y meteorológica

- **Ruta geodésica y perfil vertical:** La ruta sigue la geodésica WGS84 entre origen y destino, muestreada como máximo cada `5 km` a una velocidad de referencia de `700 km/h`. El crucero inicial es `FL300` (configurable entre `FL200` y `FL360` de `1000` en `1000 ft`), con ascenso y descenso a `1800 ft/min` (o perfil triangular si el tramo no permite crucero).
- **Columna vertical y capa superficial:** La altitud de presión se sitúa en los niveles ERA5 mediante atmósfera estándar (ISA) y el geopotencial del modelo. Los niveles cuya presión queda por debajo de la presión superficial modelada (`sp`) se excluyen; junto al suelo se recurre a la capa superficial (`u10`, `v10`, `t2m`) sin extrapolar fuera de la malla.
- **Campos horarios discretos:** No se interpola en el tiempo entre horas ERA5; mapa, perfil e indicadores cambian al campo de la hora siguiente al cruzar cada hora UTC.
- **Indicadores y límites físicos:**
  - **Ellrod1 (`D × S`, `s⁻²`):** Evaluado a `<= 500 hPa` como índice de turbulencia en aire claro en ERA5 (no es EDR ni un PIREP). El viento máximo de la corriente en chorro nunca se etiqueta como turbulencia.
  - **Cizalladura vertical (`1000 × S`, `m/s/km`):** Evaluada en ascenso y descenso a altura geopotencial `<= 5000 m`. No diagnostica microrráfagas ni cizalladura de pista.
  - **Potencial de engelamiento (`I = mT × (0,2·mRH + 0,8·mL) × mS`):** Combina temperatura, humedad relativa y contenido de agua líquida nubosa (`clwc`). Si hay agua líquida modelada con humedad inferior al `50 %` entre `-25 °C` y `0 °C`, el tramo se marca como no evaluable.
  - **Precipitación (`tp`):** Se presenta siempre como la acumulación de la hora que termina a la hora UTC mostrada, nunca como intensidad instantánea.

Para consultar la especificación completa y las decisiones de diseño:
- [docs/spec.md](docs/spec.md) — Especificación funcional y contrato de comportamiento
- [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md) — Decisiones de cartografía, renderizado y empaquetado de datos
- [datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md](datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md) — Fórmulas y calibración de los indicadores

---

## Estructura del repositorio y verificación

```text
briefing-meteorologico-aeronautico/
├── client/                  # Frontend React 19 + TypeScript + Vite (mapas Canvas/SVG y perfiles)
├── src/
│   ├── skybrief/            # Servicio FastAPI, parser METAR/TAF, geodesia, interpolación, indicadores
│   └── preparacion/         # CLIs offline: skybrief-catalogo, skybrief-era5, skybrief-verificar
├── datos/
│   ├── catalogo/            # Catálogo europeo versionado (795 aeropuertos)
│   └── episodios/           # Manifiestos de episodios (manifiesto.json); aquí viven los .nc locales
├── datos-piloto/            # Recortes piloto ERA5, scripts y notas del método de indicadores
├── docs/                    # Especificación, decisiones técnicas y póster del concurso EIIIA
├── tests/                   # Tests unitarios, capa superficial, verificación e integración
└── pyproject.toml           # Metadatos del paquete Python, dependencias y comandos CLI
```

### Tests y comprobaciones de build

```bash
# Instalar dependencias de desarrollo (pytest)
uv sync --extra dev

# Ejecutar la suite completa (requiere los .nc de ERA5 para el test de integración con datos reales)
uv run pytest

# Ejecutar todos los tests que NO requieren descargar los .nc de ERA5 (21 tests)
uv run pytest -k "not test_episodios_reales_concurso_y_cinco_pares"

# Comprobación de tipos, build de producción y linter del frontend
npm --prefix client run build
npm --prefix client run lint
```

---

## Fuentes de datos, atribuciones y aviso

- **Campos de reanálisis atmosférico:** [Copernicus Climate Change Service (C3S)](https://cds.climate.copernicus.eu/) — *ERA5 hourly data on pressure levels* y *single levels* (*Licence to use Copernicus Products*).
- **Aeropuertos y pistas:** [OurAirports](https://ourairports.com/) (Dominio público).
- **Partes meteorológicos actuales (METAR/TAF):** [Aviation Weather Center Data API](https://aviationweather.gov/data/api/).
- **Costas del mapa:** [Natural Earth](https://www.naturalearthdata.com/) 1:110m (Dominio público).
- **Tipografía:** Inter e IBM Plex Mono (SIL Open Font License).

> **Aviso de uso no operacional:** SkyBrief es un prototipo académico diseñado con fines docentes y de análisis exploratorio. Las rutas trazadas son geodésicas ilustrativas (no representan aerovías ni planes de vuelo reales) y sus indicadores **no** sustituyen avisos meteorológicos oficiales, SIGMET ni herramientas operativas de planificación de vuelo.

---

## Licencia

El código fuente de este proyecto se distribuye bajo la [Licencia MIT](LICENSE). Los conjuntos de datos de terceros conservan sus respectivas licencias y atribuciones indicadas arriba.
