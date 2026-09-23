# SkyBrief

Aplicación local para el concurso. Consulta el METAR y el TAF de un aeropuerto europeo, el mapa de dos episodios ERA5 y la geodésica entre dos aeropuertos, con perfil e indicadores.

La hora del parte actual y la hora del episodio no se mezclan. Los episodios históricos se leen de archivos ya preparados: la demostración no tiene que descargar ERA5. El parte actual sí usa la red y, si falla, la última caché con su fecha.

## Arranque

En dos terminales, desde esta carpeta:

```text
uv sync
uv run uvicorn skybrief.main:app --host 127.0.0.1 --port 8000
```

```text
npm --prefix cliente install
npm --prefix cliente run dev
```

La interfaz queda en `http://127.0.0.1:5173` y llama al servicio por `/api`. Comprobaciones:

```text
uv run pytest
npm --prefix cliente run build
```

## Datos

El catálogo candidato está en `datos/catalogo/candidatos.json`: 795 aeropuertos, la misma instantánea de OurAirports citada en las fuentes (los hashes coinciden) e incluye León (LELN). Para regenerarlo:

```text
uv run skybrief-catalogo
```

Los NetCDF del concurso no van en Git. Hoy el servicio abre las muestras piloto de dos horas que ya están en `datos-piloto/`. Sirven para desarrollar y para ver el mapa, y la interfaz las señala como muestra, no como jornada del concurso. Faltan horas y, en superficie, la presión al nivel del mar, la temperatura a 2 m, la nubosidad y la precipitación.

Para preparar una jornada completa hace falta el extra de Copernicus y el `.cdsapirc` del usuario, que no se copia al repositorio:

```text
uv sync --extra preparacion
uv run skybrief-era5 2023-11-02
uv run skybrief-era5 2024-03-01
uv run skybrief-verificar
```

`skybrief-verificar` copia los archivos a `datos/episodios/`, escribe hashes y horas, y sólo publica `datos/catalogo/catalogo.json` si las dos jornadas están completas y el catálogo común sigue teniendo al menos 700 aeropuertos, con LELN.

## Qué calcula

La ruta es la geodésica WGS84, muestreada como máximo cada 5 km, a 700 km/h. El crucero inicial es FL300; el perfil sube y baja a 1800 ft/min y, si no cabe, es triangular. Los indicadores siguen el método de `datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md`. El viento del chorro no se etiqueta como turbulencia. La precipitación, cuando exista en el archivo, es la acumulación de la hora que termina a la hora mostrada.

Las decisiones de mapa y de formato están en [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md). El comportamiento acordado sigue en [docs/spec.md](docs/spec.md).
