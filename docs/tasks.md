# Tareas de implementación de SkyBrief

**Estado:** en curso. La base, el catálogo candidato, el cálculo, los partes y la interfaz funcionan con las muestras piloto. Siguen abiertas la descarga de las dos jornadas completas, el catálogo publicado tras la cobertura y la aceptación sobre ese paquete. La numeración señala dependencias, no obliga a trabajar en serie cuando el plan admite paralelo.

## 1. Base y contratos

- [x] **1.1** Preparar cliente React/TypeScript/Vite, servicio FastAPI con `uv`, scripts de preparación separados y comandos documentados de arranque y prueba. Criterio: ambos procesos arrancan localmente y el cliente consume una respuesta real del servicio.
- [x] **1.2** Definir esquemas compartidos de aeropuerto, episodio, campo, mapa, parte actual, ruta, muestra, indicador y disponibilidad. Criterio: hora UTC, nivel, unidad, fuente y estados `sin dato`/`no evaluable`/`sin señal` no se pierden entre preparación, API e interfaz.
- [x] **1.3** Probar con el piloto una base meteorológica, contornos, vectores, leyenda, valor al inspeccionar y marcador sincronizado con perfil. Elegir y registrar librerías de mapa, gráficas y formato de productos preparados tras comprobar rendimiento y accesibilidad.
- [x] **1.4** Definir manifiesto de datos y exclusiones de Git para binarios voluminosos y credenciales. Criterio: se puede reconstruir y verificar el paquete local sin exponer `.cdsapirc` ni depender de él durante la demostración.

## 2. Datos preparados

- [x] **2.1** Obtener una instantánea versionada de OurAirports y crear el catálogo europeo: OACI, nombre, país/ciudad, coordenadas, elevación, pistas abiertas y orientaciones verdaderas válidas. Contrastar aeropuertos destacados y garantizar LELN.
- [ ] **2.2** Descargar y preparar la jornada completa del 2 de noviembre de 2023 con los 23 niveles, variables de altura y superficie especificadas; registrar consulta, licencias/atribución, unidades, resolución, tamaño y hashes.
- [ ] **2.3** Repetir la preparación para el 1 de marzo de 2024 con el mismo ámbito y formato. Criterio de 2.2 y 2.3: 24 horas UTC y todas las variables obligatorias validadas antes de habilitar el episodio.
- [ ] **2.4** Verificar cobertura de ambos campos para cada aeropuerto, cada geodésica posible y vecinos de interpolación; fijar un catálogo idéntico de **al menos 700** miembros válidos. Comprobar LELN y los cinco pares destacados en ambos episodios.
- [ ] **2.5** Producir paquete local de concurso con manifiestos, versiones y procedimiento de preparación; medir arranque, lectura y espacio en disco sin descarga en la demo.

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

- [x] **5.1** Integrar el lenguaje visual común de AeroLab una vez cerrado; crear navegación de las tres tareas, ejemplos de inicio, selectores de aeropuerto/episodio/hora y persistencia del estado compartido sin confundir reloj actual e histórico.
- [x] **5.2** Construir ficha actual con síntesis, desglose y parte original; resolver lectura con/sin red, caché fechada, partes ausentes y pista sin selección.
- [x] **5.3** Construir mapa sinóptico europeo independiente de la ruta: familias de superficie y niveles 850/700/500/350/300/250/200 hPa, presets y explorador de los 23 niveles, base única, capas compatibles, leyendas, unidades, hora, inspección de punto y capas no disponibles.
- [x] **5.4** Construir ruta, mapa, perfil y reproducción con avión y marcador sincronizados. Criterio: al cruzar cada hora cambia el campo completo, sin mezcla temporal; se distinguen hora simulada y hora de ERA5, y el usuario puede pausar y desplazarse.
- [x] **5.5** Presentar los tres indicadores por tramo/fase y su detalle de variables, fórmula y categoría; mostrar `sin dato` y `no evaluable` correctamente. Ofrecer selección de pista para origen y destino fechados.
- [x] **5.6** Revisar interacción con teclado, etiquetas, foco, contraste, significado sin depender sólo de color, movimiento reducido y pantallas de exposición y estrechas. Evitar controles técnicos obligatorios en la primera lectura.

## 6. Aceptación y entrega

- [ ] **6.1** Automatizar comprobaciones numéricas y de contrato para catálogo/cobertura, geodésicas, tiempos, perfil, interpolación, pista y riesgos; usar casos sintéticos además de episodios reales donde aporten evidencia.
- [ ] **6.2** Recorrer visual y funcionalmente los [seis criterios de aceptación](spec.md#comprobaciones-de-aceptación): cinco pares destacados en ambos episodios, otra ruta del catálogo, mapa sin ruta, parte actual, salto horario, FL alternativo y estados de ausencia.
- [ ] **6.3** Contrastar escalas y conclusiones con el método y los pilotos; revisar que el chorro no se nombre turbulencia, que la precipitación indique la hora acumulada y que las fuentes/limitaciones aparezcan donde corresponde.
- [ ] **6.4** Ensayar la demostración con el paquete local y sin red para los episodios; comprobar tiempos, pasos de arranque y recuperación. Repetir la ficha actual con conexión y con caché.
- [ ] **6.5** Actualizar README y documentación viva con arquitectura efectiva, preparación de datos, atribuciones, comandos, resultados de aceptación y límites; cerrar tareas y retirar estos artefactos del estado activo cuando el producto esté entregado.
