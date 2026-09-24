# Tareas de implementación de SkyBrief

**Estado:** refinamiento de integración y aceptación. Están preparados los dos episodios ERA5 y el catálogo común de 795 aeropuertos. La revisión interactiva del 24 de septiembre detectó un proxy dirigido a otro servicio y supuestos no identificados en la capa superficial; se corrigieron y deben quedar cubiertos por la aceptación final. Siguen pendientes la auditoría de accesibilidad y teclado (5.6), el recorrido de los seis criterios (6.2) y el ensayo de demostración en vivo (6.4).

## 1. Base y contratos

- [x] **1.1** Preparar cliente React/TypeScript/Vite (`client/`), servicio FastAPI con `uv`, scripts de preparación separados y comandos documentados de arranque y prueba (`port 8000`). Criterio: ambos procesos arrancan localmente y el cliente consume una respuesta real del servicio.
- [x] **1.2** Definir esquemas compartidos de aeropuerto, episodio, campo, mapa, parte actual, ruta, muestra, indicador y disponibilidad. Criterio: hora UTC, nivel, unidad, fuente y estados `sin dato`/`no evaluable`/`sin señal` no se pierden entre preparación, API e interfaz.
- [x] **1.3** Probar con el piloto una base meteorológica, contornos, vectores, leyenda, valor al inspeccionar y marcador sincronizado con perfil. Elegir y registrar librerías de mapa, gráficas y formato de productos preparados tras comprobar rendimiento y accesibilidad.
- [x] **1.4** Definir manifiesto de datos y exclusiones de Git para binarios voluminosos y credenciales. Criterio: se puede reconstruir y verificar el paquete local sin exponer `.cdsapirc` ni depender de él durante la demostración.

## 2. Datos preparados

- [x] **2.1** Obtener una instantánea versionada de OurAirports y crear el catálogo europeo: OACI, nombre, país/ciudad, coordenadas, elevación, pistas abiertas y orientaciones verdaderas válidas. Contrastar aeropuertos destacados y garantizar LELN.
- [x] **2.2** Descargar y preparar la jornada completa del 2 de noviembre de 2023 con los 23 niveles, variables de altura y superficie especificadas; registrar consulta, licencias/atribución, unidades, resolución, tamaño y hashes.
- [x] **2.3** Repetir la preparación para el 1 de marzo de 2024 con el mismo ámbito y formato. Criterio de 2.2 y 2.3: 24 horas UTC consecutivas y todas las variables obligatorias validadas con `verificar.py` antes de habilitar el episodio.
- [x] **2.4** Verificar cobertura de ambos campos para cada aeropuerto, cada geodésica posible y vecinos de interpolación; fijar un catálogo idéntico de **al menos 700** miembros válidos. Comprobar LELN y los cinco pares destacados en ambos episodios.
- [x] **2.5** Producir paquete local de concurso con manifiestos, versiones y procedimiento de preparación; medir arranque, lectura y espacio en disco sin descarga en la demo.

## 3. Cálculo y API de episodios

- [x] **3.1** Implementar lectura de campos y consulta espacial por hora/nivel, con conversión de unidades, límites de cobertura, interpolación horizontal/vertical y exclusión de niveles bajo superficie. Probar bordes, faltantes y correspondencia entre presión, geopotencial y FL.
- [x] **3.2** Calcular geodésica WGS84 para cualquier par distinto del catálogo, distancia, muestras a máximo 5 km y duración a 700 km/h; admitir sólo salidas cuyo recorrido termina dentro de las 24 horas disponibles.
- [x] **3.3** Construir perfil desde elevaciones de aeropuertos con 1800 ft/min, FL300 inicial y selector FL200–FL360 cada 1000 ft. Probar ascenso, crucero, descenso y perfil triangular sin crucero en rutas cortas.
- [x] **3.4** Recalcular Ellrod1, gradiente vectorial vertical y potencial de engelamiento con ecuaciones, dominios y umbrales internos documentados. Probar magnitudes, categorías, ausencia de datos y humedad/líquido discordantes. Contrastar varias rutas y alturas en los dos episodios; no reutilizar resultados de N975.
- [x] **3.5** Calcular componentes de viento para todas las cabeceras válidas, rachas por separado, empate de 2 kt, calma/VRB y ausencia de datos. Usar la misma regla con viento METAR y viento ERA5.
- [x] **3.6** Exponer catálogo/búsqueda, episodios, mapas, perfil, ruta, indicadores y detalle técnico mediante la API. Criterio: ninguna respuesta presenta una hora, nivel, variable o riesgo ambiguos.

## 4. Aeropuerto actual

- [x] **4.1** Integrar la Data API de Aviation Weather Center a través del servicio, con límite de consulta, caché fechada y conservación del texto original; probar red, error, ausencia y recuperación desde caché.
- [x] **4.2** Interpretar METAR real y sus grupos presentes para síntesis y desglose: viento, visibilidad/RVR, tiempo, nubosidad/octas, temperatura y presión. Guardar ejemplos de prueba verificables, incluidos grupos ausentes y `VRB`.
- [x] **4.3** Interpretar TAF con emisión, validez, periodos, cambios, condiciones temporales y probabilísticas. Distinguir TAF vigente, caducado y ausente; no inventar un pronóstico cuando falta.
- [x] **4.4** Integrar pistas, orientación, componentes de viento y selección meteorológica en la ficha, junto a las tres lecturas y las horas de observación, emisión y consulta.

## 5. Interfaz e integración

- [x] **5.1** Integrar el lenguaje visual común de AeroLab; crear navegación de las tres tareas, ejemplos de inicio, selectores de aeropuerto/episodio/hora y persistencia del estado compartido sin confundir reloj actual e histórico.
- [x] **5.2** Construir ficha actual con síntesis, desglose y parte original; resolver lectura con/sin red, caché fechada, partes ausentes y pista sin selección. La vista de resumen extrae la síntesis real sin fijar valores por OACI ni inventar cronologías.
- [x] **5.3** Mapa sinóptico europeo independiente de la ruta: familias de superficie y niveles 850/700/500/350/300/250/200 hPa, presets y explorador de los 23 niveles, base única, capas compatibles, leyendas, unidades, hora, inspección de punto y capas no disponibles. (Implementado con selector de episodio, familias, explorador de 23 niveles, preajustes y modo sin ruta).
- [x] **5.4** Ruta, mapa, perfil y reproducción sincronizados. Criterio: al cruzar cada hora salta el campo completo sin mezcla temporal; se sincronizan hora simulada del avión y del campo según la duración del vuelo calculada, sin waypoints ni perfiles de terreno ficticios.
- [x] **5.5** Presentar los tres indicadores por tramo/fase y su detalle de variables, fórmula y categoría; mostrar `sin dato` y `no evaluable` correctamente. Ofrecer selección de pista para origen y destino fechados.
- [ ] **5.6** Revisar interacción con teclado, etiquetas, foco, contraste, significado sin depender sólo de color, movimiento reducido y pantallas de exposición y estrechas. (Implementados controles nativos accesibles, anillos de foco y diálogo modal accesible; pendiente auditoría y acreditación final en navegador/pantalla de exposición).

## 6. Aceptación y entrega

- [x] **6.1** Automatizar comprobaciones numéricas y de contrato para catálogo/cobertura, geodésicas, tiempos, perfil, interpolación, pista y riesgos; usar casos sintéticos además de episodios reales donde aporten evidencia (incluyendo validación estricta ERA5 en `test_verificar.py` y `test_nucleo.py`).
- [ ] **6.2** Recorrer visual y funcionalmente los [seis criterios de aceptación](spec.md#comprobaciones-de-aceptación): cinco pares destacados en ambos episodios, otra ruta del catálogo, mapa sin ruta, parte actual, salto horario, FL alternativo y estados de ausencia. (Automatizado en suite de tests; pendiente recorrido interactivo visual en pantalla).
- [x] **6.3** Contrastar escalas y conclusiones con el método y los pilotos; revisar que el chorro no se nombre turbulencia, que la precipitación indique la hora acumulada y que las fuentes/limitaciones aparezcan donde corresponde.
- [ ] **6.4** Ensayar la demostración con el paquete local y sin red para los episodios; comprobar tiempos, pasos de arranque y recuperación. Repetir la ficha actual con conexión y con caché. (Comprobado funcionamiento offline del motor y catálogo; pendiente ensayo final de demostración con y sin red).
- [x] **6.5** Actualizar README y documentación viva con arquitectura efectiva, preparación de datos, atribuciones, comandos, resultados de aceptación y límites; cerrar tareas y retirar estos artefactos del estado activo cuando el producto esté entregado.

## 7. Refinamiento detectado en la revisión del 24 de septiembre

- [x] **7.1 Integración local.** Conectar Vite con el servicio SkyBrief real, hacer configurable el puerto y comprobar salud, partes y ruta desde el puerto de la interfaz. Mostrar carga, error de conexión y ausencia real como estados distintos.
- [x] **7.2 Catálogo seleccionable.** Buscar por OACI, nombre y ciudad en los 795 aeropuertos; elegir cualquier par distinto con teclado y conservarlo entre vistas. La búsqueda permite llegar a miembros que no se ven en el encuadre del mapa.
- [x] **7.3 Procedencia de la capa superficial.** Usar únicamente las variables disponibles a 10 m, 2 m y presión superficial; no copiar humedad/deformación ni fijar agua líquida a cero. Propagar `sin dato` por dependencia de cada indicador, y exponer presión ISA, presión evaluada y recorte a superficie sin confundirlas con altitud del perfil.
- [x] **7.4 Resumen y mapa.** Contrastar tarjetas METAR/TAF, fecha y hora del episodio, ruta, escala/leyenda y estados de carga con la especificación y las capturas de referencia. Se corrigieron controles cartográficos inactivos, etiquetas de telemetría no respaldadas, encuadre de rutas largas, fecha y FL inicial. El mapa sinóptico abre sin ruta, inspecciona celdas y la ruta se activa como capa opcional.
- [ ] **7.5 Aceptación interactiva.** Verificar en escritorio y anchuras estrechas el flujo LEBL–LFPG y varios pares alternativos (incluido LELN), mapa sinóptico independiente, detalle de aeropuerto, ausencia/caché de partes, cambio de hora/FL y lectura de indicadores; registrar cualquier límite que permanezca.
- [x] **7.6 Capas sinópticas combinadas.** Permitir elegir contornos de una variable distinta de la base, con hora y nivel compatibles (por ejemplo, isobaras sobre nubosidad), tal como exige la especificación. Verificado en la aplicación: el preset «Presión y nubosidad» muestra nubosidad como base e isobaras MSL como contornos, con hora y superficie indicadas.

## 8. Refinamiento de lectura y mapas aprobado el 24 de septiembre

- [x] **8.1 Lectura de partes.** Resumen sin imágenes ni duplicación de grupos/código; ficha con resumen breve, campos interpretados y original realmente distintos, más horas, ausencias y antigüedad legibles.
- [x] **8.2 Pista y marco.** Simplificar el texto de selección sin cambiar la regla; ampliar y separar pista/flecha; reducir el pie a identidad y acceso a fuentes, conservando las atribuciones.
- [x] **8.3 Aeropuertos.** Retirar destacados, permitir ampliar, zoom, desplazamiento y restablecer mapa, conservando búsqueda y selección de todo el catálogo.
- [x] **8.4 Sinóptico.** Superponer ruta por defecto cuando exista, conservar modo sin ruta y selector de capa; mejorar cartografía, contraste, ampliación y leyendas responsivas.
- [ ] **8.5 Aceptación.** Compilar y recorrer la revisión en escritorio y móvil, ratón y teclado, con ruta y sin ella; comprobar partes ausentes/guardados, pistas sin selección, leyendas, escalas y desbordamiento. Registrar la opción cartográfica y sus límites.
