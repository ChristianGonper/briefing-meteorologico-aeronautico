# Extracción piloto de ERA5

**Fecha de la prueba inicial:** 23 de septiembre de 2026. Se descargaron dos muestras pequeñas mediante la API oficial de Copernicus CDS para comprobar acceso, estructura y unidades. La prueba se amplió después con [Barcelona–Madrid en marzo de 2024](barcelona-madrid-2024-03-01/README.md), el [contraste de noviembre de 2023](barcelona-madrid-2023-11-02/README.md) y un [mapa y recorte europeo](europa-chorro-2023-11-02/README.md).

## Solicitudes

Ambas solicitudes usan el producto `reanalysis`, el 1 de marzo de 2024 a las **12:00 y 13:00 UTC**, el área `[45, -5, 40, 5]` en orden norte-oeste-sur-este, y salida NetCDF sin empaquetar.

| Archivo | Conjunto CDS | Variables solicitadas | Niveles | Tamaño |
|---|---|---|---|---:|
| [niveles-presion.nc](niveles-presion.nc) | [`reanalysis-era5-pressure-levels`](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-pressure-levels) | `u_component_of_wind`, `v_component_of_wind`, `geopotential`, `temperature` | 250 y 300 hPa | 86 385 bytes |
| [superficie.nc](superficie.nc) | [`reanalysis-era5-single-levels`](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels) | `10m_u_component_of_wind`, `10m_v_component_of_wind` | 10 m sobre la superficie del modelo | 42 757 bytes |

La [guía oficial de descarga](https://confluence.ecmwf.int/pages/viewpage.action?pageId=529421364) documenta la selección por área, horas, variables y niveles. La autenticación utilizó el archivo local `.cdsapirc` del usuario; las credenciales no forman parte de estos archivos ni de la documentación.

## Comprobación del contenido

Los dos archivos son NetCDF4 y contienen las dos horas solicitadas, 21 latitudes de 45° a 40° N y 41 longitudes de 5° O a 5° E. En `niveles-presion.nc` aparecen 300 y 250 hPa, con `u`, `v`, `z` y `t` de forma `2 × 2 × 21 × 41`; sus **3 444 valores por variable son finitos**. Las unidades declaradas son m/s para `u` y `v`, m²/s² para `z` y kelvin para `t`.

En `superficie.nc` aparecen `u10` y `v10` de forma `2 × 21 × 41`; sus **1 722 valores por variable son finitos** y están declarados en m/s. Ambos archivos exponen `valid_time` en segundos desde 1970-01-01 y las coordenadas en grados. La inspección se hizo con `netCDF4` desde un script temporal gestionado con `uv`.

## Alcance de esta primera muestra

La descarga oficial funciona y permite obtener muestras pequeñas con las variables, horas y niveles esperados. Por sí sola, esta primera muestra no establece el tamaño de una cobertura europea con varias horas y niveles ni la utilidad de ERA5 para los riesgos de la ruta.

Las pruebas posteriores ya cubren esas preguntas con dos episodios, 23 niveles, indicadores reproducibles y un recorte europeo. El [marco de diagnósticos](../../docs/diagnosticos-candidatos.md) recoge la decisión de este paso.
