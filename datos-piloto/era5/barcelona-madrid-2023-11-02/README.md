# Contraste de la ruta Barcelona–Madrid: 2 de noviembre de 2023

Este caso reutiliza la [ruta N975 con enlaces estimados](../barcelona-madrid-2024-03-01/ruta-lebl-lemd.geojson), el [método y las escalas internas](../barcelona-madrid-2024-03-01/metodo-indicadores.md) y el [analizador](../barcelona-madrid-2024-03-01/analizar-perfil.py). Cambia únicamente la fecha y los campos ERA5. Se mantiene salida a las **12:20 UTC**, 500 km/h de media, crucero nominal a 30 000 ft y ascenso/descenso a 2000 ft/min. La llegada calculada es a las **13:21 UTC**.

Los archivos [de 23 niveles](niveles-presion-espana-23-niveles.nc) y [de superficie](superficie-espana.nc) cubren el mismo rectángulo de España que el piloto de marzo, en las horas **12:00 y 13:00 UTC** del 2 de noviembre de 2023. Se pidieron a [Copernicus CDS](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-pressure-levels) las mismas seis variables en altura y tres de superficie. El archivo de niveles ocupa **3 011 641 bytes** y el de superficie **129 338 bytes**. El [CSV de 110 muestras](muestreo-perfil.csv) se genera con:

`uv run --script ../barcelona-madrid-2024-03-01/analizar-perfil.py --date 2023-11-02 --data-dir .`

Hay **107** muestras con niveles válidos. En la N975, el máximo de Ellrod1 es aproximadamente **2,82×10⁻⁶ s⁻²** en crucero, con viento a lo largo del crucero entre **57 y 78 m/s**. La cizalladura alcanza **19,4 m/s/km** en descenso sobre la N975. El indicador de engelamiento muestra una señal **media** en ascenso sobre la N975, donde temperatura, humedad y líquido nuboso son coherentes. Diez muestras con líquido modelado y humedad relativa baja se marcan **«datos discordantes»**, sin asignarles categoría de engelamiento. Todas las severidades citadas son las del [método interno del piloto](../barcelona-madrid-2024-03-01/metodo-indicadores.md).

El [mapa europeo del mismo episodio](../europa-chorro-2023-11-02/README.md) muestra una banda de viento intenso. Este caso sirve para contrastar un episodio dinámico con el [caso de marzo de 2024](../barcelona-madrid-2024-03-01/README.md), que tiene señal CAT mucho menor. No se trasladan umbrales de un caso al otro.
