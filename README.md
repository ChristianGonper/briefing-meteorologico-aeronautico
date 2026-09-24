# SkyBrief

Aplicación local para el concurso. Consulta el METAR y el TAF de un aeropuerto europeo, el mapa de dos episodios ERA5 y la geodésica entre dos aeropuertos, con perfil e indicadores.

La hora del parte actual y la hora del episodio no se mezclan. Los episodios históricos se leen de archivos ya preparados: la demostración no tiene que descargar ERA5. El parte actual sí usa la red y, si falla, la última caché con su fecha.

## Arranque

En dos terminales, desde esta carpeta:

```text
uv sync
uv run uvicorn skybrief.main:app --host 127.0.0.1 --port 8001
```

```text
npm --prefix client install
npm --prefix client run dev
```

La interfaz queda en `http://127.0.0.1:5173` (o en el siguiente puerto libre) y llama al servicio por `/api` (en el puerto 8001). Si el servicio usa otro puerto, configura `SKYBRIEF_API_TARGET` antes de arrancar Vite. Comprobaciones:

```text
uv run pytest
npm --prefix client run build
```

## Datos

El catálogo candidato está en `datos/catalogo/candidatos.json`: 795 aeropuertos, la misma instantánea de OurAirports citada en las fuentes (los hashes coinciden) e incluye León (LELN). Para regenerarlo:

```text
uv run skybrief-catalogo
```

Los NetCDF del concurso no van en Git, pero el paquete de concurso está completamente preparado en local (`datos/episodios/2023-11-02/` y `datos/episodios/2024-03-01/`), verificado con 24 horas consecutivas UTC, 23 niveles de presión y variables de superficie. El catálogo común publicado (`datos/catalogo/catalogo.json`) cuenta con 795 aeropuertos validados para ambos episodios, incluyendo León (LELN) y todos los pares destacados.

Para verificar los datos locales o preparar nuevas jornadas con Copernicus:

```text
uv sync --extra preparacion
uv run skybrief-verificar
```

`skybrief-verificar` valida dimensiones, horas consecutivas, unidades y rangos físicos de los episodios, comprueba que cada aeropuerto y geodésica esté contenida en el dominio con margen de interpolación, y publica `datos/catalogo/catalogo.json`. La demostración funciona 100% de manera local y fuera de línea para la meteorología histórica.

## Qué calcula

La ruta es la geodésica WGS84, muestreada como máximo cada 5 km, a 700 km/h. El crucero inicial es FL300; el perfil sube y baja a 1800 ft/min y, si no cabe, es triangular. Los indicadores siguen el método de `datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md`. El viento del chorro no se etiqueta como turbulencia. La precipitación, cuando exista en el archivo, es la acumulación de la hora que termina a la hora mostrada.

Las decisiones de mapa y de formato están en [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md). El comportamiento acordado sigue en [docs/spec.md](docs/spec.md).
