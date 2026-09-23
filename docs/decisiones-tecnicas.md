# Decisiones técnicas de SkyBrief

**Estado:** decisiones de construcción tomadas al implementar la especificación. No cambian el producto.

## Mapa y gráficas

El mapa se dibuja en un lienzo del navegador, con la costa de Natural Earth a 1:110 millones empaquetada en el cliente. No usa teselas de un proveedor externo: las vistas históricas tienen que abrirse sin red.

La base de color, los contornos y los vectores salen de la malla ERA5 que devuelve el servicio (float32 en base64, orden little-endian). Con la malla europea de 0,25°, unas 169 × 281 celdas, el dibujo y la inspección de un punto van en el cliente. La leyenda usa una escala fija por variable, para que al cambiar de hora cambie el campo y no la escala. El perfil de la ruta es un SVG con la altitud de presión y el mismo marcador temporal que el avión del mapa.

Se probó con el recorte europeo del 2 de noviembre de 2023 a las 12:00 UTC: viento a 250 hPa, contornos de velocidad y lectura de un máximo de unos 83 m/s en el dominio completo. Ese máximo no es un diagnóstico de turbulencia.

## Servicio y archivos

FastAPI lee NetCDF4 ya preparados. El formato de concurso es el que entrega Copernicus, con nombres cortos `u`, `v`, `z`, `t`, `r`, `clwc` en altura y `u10`, `v10`, `sp`, `msl`, `t2m`, `tcc`, `tp` en superficie. No se convierte a otro binario. Los archivos grandes y `.cdsapirc` están fuera de Git; el manifiesto guarda la consulta, las horas, las unidades y el SHA-256.

El área de descarga es más amplia que el recuadro de aeropuertos —norte 75°, oeste 30°, sur 27°, este 48°— para que la geodésica y las celdas vecinas quepan. Si al verificar no salen 700 aeropuertos comunes o falta LELN, el catálogo final no se publica.

## Tipografía

Inter e IBM Plex Mono entran por paquetes OFL y el build de Vite las deja en el propio cliente. La demostración no depende de una fuente remota.
