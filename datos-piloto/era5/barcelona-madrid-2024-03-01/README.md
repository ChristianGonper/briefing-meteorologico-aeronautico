# Piloto Barcelona–Madrid con dos horas de ERA5

**Estado:** extracción y cálculo piloto para decidir productos de SkyBrief; todavía no es un caso final de demostración. Fecha del episodio: **1 de marzo de 2024, 12:00 y 13:00 UTC**. El par de aeropuertos es **LEBL → LEMD**.

## Cobertura y petición

La solicitud CDS cubre el rectángulo `[44, -19, 27, 5]` (norte, oeste, sur, este) a 0,25°. Incluye Península, Baleares, Canarias, Ceuta y Melilla, además del mar y territorios vecinos dentro del rectángulo; por tanto, no es una máscara administrativa de España. Se pidieron dos horas de `reanalysis`, NetCDF sin empaquetar.

| Archivo | Producto y variables | Niveles | Tamaño |
|---|---|---|---:|
| [niveles-presion-espana.nc](niveles-presion-espana.nc) | [`reanalysis-era5-pressure-levels`](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-pressure-levels): componentes `u`/`v`, geopotencial, temperatura, humedad relativa y agua líquida nubosa específica | 1000, 975, 950, 925, 900, 875, 850, 700, 500, 300, 250 y 200 hPa | 1 616 705 bytes |
| [niveles-presion-espana-23-niveles.nc](niveles-presion-espana-23-niveles.nc) | Las mismas variables y horas, con niveles intermedios adicionales para calcular gradientes y perfiles. **Éste se usa en el análisis de riesgos.** | 1000 a 200 hPa, 23 niveles enumerados en el método | 2 983 220 bytes |
| [superficie-espana.nc](superficie-espana.nc) | [`reanalysis-era5-single-levels`](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels): componentes `u10`/`v10` y presión en superficie | 10 m para viento; superficie del modelo para presión | 127 736 bytes |

La [documentación de ERA5](https://confluence.ecmwf.int/pages/viewpage.action?pageId=108121062) identifica las variables de humedad relativa y agua líquida nubosa en niveles de presión. La petición se hizo con el `.cdsapirc` local del usuario; ningún token se guardó en esta carpeta.

## Verificación de los archivos

Los tres archivos son NetCDF4 y registran exactamente las 12:00 y 13:00 UTC. La malla contiene **69 latitudes × 97 longitudes** (44° a 27° N; 19° O a 5° E). Las seis variables del primer archivo de niveles tienen forma `2 × 12 × 69 × 97`; las del archivo ampliado, `2 × 23 × 69 × 97`. Las tres variables de superficie tienen forma `2 × 69 × 97`. Las unidades declaradas son m/s para viento, m²/s² para geopotencial, K para temperatura, % para humedad relativa, kg/kg para agua líquida nubosa y Pa para presión superficial. El archivo ampliado copiado aquí coincide por SHA-256 con el descargado.

Se comprobaron los puntos de referencia de aeropuerto publicados por [ENAIRE para LEBL](https://aip.enaire.es/AIP/contenido_AMDT/LE_Amdt_A_2026_08_AD_2_LEBL_en.html) y [LEMD](https://aip.enaire.es/AIP/contenido_AIP/AD/AD2/LEMD/LE_AD_2_LEMD_es.html). Los nodos más cercanos de ERA5 son 41,25° N, 2° E para Barcelona y 40,5° N, 3,5° O para Madrid. A las 12:00 UTC, en esos nodos, el viento a 10 m es de aproximadamente **7,0 y 4,4 m/s**, respectivamente; a 250 hPa, de **21,8 y 13,9 m/s**. Esto verifica la lectura de variables en los extremos, no describe el viento exacto de pista.

Una comprobación geométrica provisional entre los dos puntos de referencia, muestreada sobre la malla, encontró a 250 hPa **12,9–24,8 m/s** a las 12:00 y **13,2–23,7 m/s** a las 13:00. Esa línea se usó sólo para inspeccionar cobertura y no se incorporó como ruta aeronáutica; el análisis posterior usa la traza documentada abajo.

## Traza Barcelona–Madrid

La [ruta del piloto](ruta-lebl-lemd.geojson), reproducible con [trazar-ruta.py](trazar-ruta.py), une **LEBL → BCN → N975 → AKOKI → LEMD**. La N975 sigue hacia el oeste por ANTON, XIKEN, OSLAP, SALAS, RAMON, NEXAS, DISVU, ADUXO, CJN y PALIO según [ENAIRE ENR 3.2](https://aip.enaire.es/AIP/contenido_AIP/ENR/LE_ENR_3_2_en.html). Las conexiones **LEBL–BCN** y **AKOKI–LEMD** son estimaciones geométricas entre aeropuerto y aerovía; no se desarrolla una SID o STAR para este producto.

La polilínea suma aproximadamente **508,5 km**: **465,8 km por N975**, 2,7 km de conexión de salida y 40,0 km de conexión de llegada. La aerovía procede de la AIP consultada en septiembre de 2026 y se superpone a meteorología de otros años. Esta precisión de procedencia queda en la documentación técnica; la lectura habitual de la aplicación puede mostrar sencillamente la ruta trazada, su distancia y su tiempo. La ruta se guarda separada de ERA5 para cambiarla sin descargar otra vez los campos.

## Análisis de un vuelo fechado

El [método y sus escalas internas](metodo-indicadores.md) dejan fijados los supuestos, las ecuaciones, los umbrales y los límites. [analizar-perfil.py](analizar-perfil.py) genera el [muestreo del perfil](muestreo-perfil.csv) a partir de los NetCDF y del GeoJSON. Se eligió una salida a las **12:20 UTC**, velocidad media de **500 km/h**, crucero aproximado a **30 000 ft**, ascenso y descenso nominales a **2000 ft/min**. La llegada calculada es a las **13:21 UTC**: el campo meteorológico cambia a las **13:00** con el avión en crucero.

Hay **110 muestras**, de las que **107** encuentran niveles válidos. En la N975 aparece una señal **media** de Ellrod1 en el ascenso y una señal **alta** de cizalladura según las escalas propias del piloto. El máximo de crucero de Ellrod1 queda en **bajo**. El índice de engelamiento encuentra dos muestras **altas** durante el descenso en la conexión estimada desde AKOKI. La procedencia exacta de esa conexión está documentada para responder a una consulta técnica, sin sobrecargar la lectura principal.

## Decisión que permite esta extracción

La cobertura descargada y su volumen son manejables para probar un mapa de España, una ruta Barcelona–Madrid, las fases verticales del vuelo y los indicadores de [turbulencia, cizalladura y engelamiento](../../../docs/diagnosticos-candidatos.md). El cálculo de engelamiento ya utiliza el agua líquida nubosa del modelo sin exigir una reconstrucción microfísica perfecta.

Las [pruebas de sensibilidad](sensibilidad.md) y el [segundo episodio](../barcelona-madrid-2023-11-02/README.md) contrastan estas escalas sin reajustarlas. Un [mapa europeo del segundo episodio](../europa-chorro-2023-11-02/README.md) demuestra que la corriente en chorro puede ser una capa sinóptica independiente del índice CAT. La candidatura puede escoger los momentos más expresivos de ambos casos sin presentar un indicador no calculado.
