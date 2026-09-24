# Decisiones técnicas de SkyBrief

**Estado:** decisiones de construcción tomadas al implementar la especificación. No cambian el producto.

## Mapa y gráficas

El mapa se dibuja en un lienzo del navegador, con la costa de Natural Earth a 1:110 millones empaquetada en el cliente. No usa teselas de un proveedor externo: las vistas históricas tienen que abrirse sin red.

### Revisión visual del 24 de septiembre

Se compararon dos direcciones para las mismas tareas (localizar un aeropuerto, leer un campo ERA5 y seguir una ruta): una base clara y sobria con costa marcada y una base oscura para enfatizar campos y vectores. Se eligió **base clara de contraste medio** para el explorador y mapa meteorológico de alta saturación sobre ella. Mantiene continuidad con la [identidad luminosa de AeroLab](../../concurso-prototipos-eiiia-2026/docs/identidad.md), deja distinguir tierra, mar, ruta y control sin depender de una tesela remota y conserva los campos en sus escalas propias. El explorador usa tonos tierra/agua menos blancos y el sinóptico reserva la intensidad cromática para el dato ERA5. La leyenda se dimensiona según el ancho disponible. La opción oscura exigiría rehacer por variable los contrastes de contornos y vectores y dificultaría distinguir el fondo de los campos más oscuros; no se añade como tema decorativo.

Se valoraron dos alternativas de cartografía para un posible aumento de detalle. [Natural Earth](https://www.naturalearthdata.com/downloads/) ofrece vectores a 1:50m y 1:10m y sus [condiciones](https://www.naturalearthdata.com/about/terms-of-use/) permiten distribuirlos localmente. [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) puede renderizar teselas vectoriales con un estilo propio; [PMTiles](https://docs.protomaps.com/pmtiles/) permite servir un único archivo local con solicitudes por rango y usarlo con MapLibre. Esas opciones requieren preparar un paquete cartográfico, medir tamaño/rendimiento y alinear proyección, inspección y ruta con la malla ERA5. Esta revisión conserva el SVG/canvas local ya validado y cambia su presentación e interacción. Si se incorpora una base más detallada, deberá seguir disponible sin red durante la demostración y conservar atribuciones conforme al origen elegido.

La base de color, los contornos y los vectores salen de la malla ERA5 que devuelve el servicio (float32 en base64, orden little-endian). Con la malla europea de 0,25°, unas 169 × 281 celdas, el dibujo y la inspección de un punto van en el cliente. La leyenda usa una escala fija por variable, para que al cambiar de hora cambie el campo y no la escala. El perfil de la ruta es un SVG con la altitud de presión y el mismo marcador temporal que el avión del mapa.

Se probó con el recorte europeo del 2 de noviembre de 2023 a las 12:00 UTC: viento a 250 hPa, contornos de velocidad y lectura de un máximo de unos 83 m/s en el dominio completo. Ese máximo no es un diagnóstico de turbulencia.

## Servicio y archivos

FastAPI lee NetCDF4 ya preparados. El formato de concurso es el que entrega Copernicus, con nombres cortos `u`, `v`, `z`, `t`, `r`, `clwc` en altura y `u10`, `v10`, `sp`, `msl`, `t2m`, `tcc`, `tp` en superficie. No se convierte a otro binario. Los archivos grandes y `.cdsapirc` están fuera de Git; el manifiesto guarda la consulta, las horas, las unidades y el SHA-256.

El área de descarga es más amplia que el recuadro de aeropuertos —norte 75°, oeste 30°, sur 27°, este 48°— para que la geodésica y las celdas vecinas quepan. Si al verificar no salen 700 aeropuertos comunes o falta LELN, el catálogo final no se publica.

## Tipografía

Inter e IBM Plex Mono entran por paquetes OFL y el build de Vite las deja en el propio cliente. La demostración no depende de una fuente remota.
