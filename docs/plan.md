# Plan de implementación de SkyBrief

**Estado:** en fase de aceptación final (septiembre de 2026), a partir de la [especificación aprobada](spec.md). Las fases 1 a 5 y las pruebas automatizadas (6.1, 6.3) están implementadas y verificadas. Se sigue la acreditación interactiva de aceptación en [tasks.md](tasks.md).

## Resultado y fronteras

Construir una aplicación local presentable en el concurso con tres recorridos: aeropuerto actual (METAR/TAF), mapa sinóptico europeo y ruta fechada con perfil e indicadores. Los dos episodios ERA5 preparados compartirán un catálogo de al menos 700 aeropuertos y funcionarán sin descarga durante la demostración. Los partes actuales tendrán consulta por red y caché fechada. La [especificación](spec.md) fija comportamiento y aceptación; el [método de indicadores](../datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md) fija ecuaciones y cortes. Este plan sólo ordena la construcción.

El código de `metar-stall` y `simulador-riesgos-aeronauticos` queda como antecedente, sin heredarlo. Los datos piloto sirven para contrastar métodos, no para entregar resultados precalculados de las nuevas rutas. El diseño visual final depende de las decisiones comunes de [AeroLab](../../concurso-prototipos-eiiia-2026/docs/identidad.md); la infraestructura, los contratos y los cálculos pueden avanzar antes.

## Arquitectura de trabajo

- **Interfaz:** aplicación React con TypeScript y Vite. Tres vistas navegables con selección compartida de aeropuertos y episodio; hora sinóptica independiente de la reproducción de ruta. Gráficos y mapa interactivos se eligen mediante una prueba técnica temprana de capas, leyendas, rendimiento y accesibilidad, antes de construir todas las vistas. Se cargan los recursos cartográficos pesados sólo cuando se usan.
- **Servicio local:** API Python con FastAPI, entorno y dependencias mediante `uv`. Centraliza catálogo, partes actuales, metadatos, productos del episodio, cálculo de ruta e indicadores. Las operaciones numéricas o de lectura bloqueantes se aíslan para que una petición costosa no congele el servicio.
- **Preparación reproducible:** procesos Python separados de la aplicación descargan, verifican y transforman ERA5 y el catálogo. El servicio sólo abre productos preparados. Los archivos voluminosos y las credenciales quedan fuera de Git; se conservan manifiestos, versiones, parámetros, hashes y pasos para reconstruir el paquete local. Las credenciales CDS del usuario se usan sólo en la preparación y no se copian al producto.
- **Contratos:** respuestas con hora UTC, episodio/fuente, nivel, unidad y estado de disponibilidad explícitos. Separar `sin dato`, `no evaluable` y `sin señal` en datos y presentación. El cliente no inferirá riesgos a partir del color de una imagen ni analizará METAR/TAF por su cuenta.

La elección de librerías de mapa, gráficas y lectura meteorológica se cerrará con una prueba pequeña en la fase 1. Se escogerán por compatibilidad con los campos, lectura de contornos y vectores, interacción fluida y posibilidad de ejecución local; no es una nueva decisión de producto.

## Fases y dependencias

### 1. Base y prueba de integración

Crear la estructura mínima de cliente, servicio y preparación, comandos locales y contratos tipados. Probar con una pequeña muestra real que un mapa puede mostrar base coloreada, contornos y viento en una misma hora y nivel, con consulta de valores y leyenda; comprobar igualmente el perfil sincronizado con un marcador. Elegir entonces las librerías. Preparar un modo de desarrollo que no dependa de descargar ERA5 cada vez.

**Salida:** aplicación y API arrancan localmente; el formato de productos preparados y las respuestas queda fijado; la prueba cartográfica resuelve el principal riesgo de integración.

### 2. Catálogo y dos episodios europeos

Construir y depurar el catálogo con OurAirports y comprobación puntual de pistas destacadas. Descargar y preparar la jornada completa de **2 de noviembre de 2023** y **1 de marzo de 2024** para el ámbito europeo necesario, con 23 niveles y campos de superficie de la especificación. Validar todas las horas, unidades, cobertura de aeropuertos y márgenes de interpolación. Sólo publicar el catálogo común cuando ambos episodios cubran todos sus miembros; ajustar el ámbito de descarga o depurar registros si falla la comprobación, conservando el mínimo de 700 y LELN. Documentar tamaño y forma de distribuir el paquete local de demostración.

**Salida:** catálogo y dos paquetes con manifiestos reproducibles. Esta fase es requisito para la aceptación final de mapas y rutas, aunque las otras líneas de trabajo pueden desarrollarse con el piloto.

### 3. Motor meteorológico y rutas

Construir lectura de campos, unidades y ausencia de datos. Implementar geodésica WGS84 y muestreo de máximo 5 km, velocidad de 700 km/h, selección de salidas que terminan dentro del episodio, perfil con ascenso/descenso de 1800 ft/min y crucero FL200–FL360. Resolver presión/geopotencial/altura, excluir niveles bajo terreno e interpolar en espacio y vertical. Evaluar Ellrod1, cizalladura vertical y potencial de engelamiento con los ámbitos y cortes ya documentados. Calcular componentes de viento y selección meteorológica de pista con la misma regla para METAR y ERA5. Exponer resultados y metadatos mediante la API.

**Salida:** resultados recalculables para cualquier par del catálogo, episodio, salida y FL admitidos. Validación numérica con casos sintéticos y los pilotos, seguida de contraste entre episodios y varias rutas; corregir reglas generales si aparece una incoherencia, sin retocar umbrales para una ruta concreta.

### 4. Partes actuales

Consultar Aviation Weather Center desde el servicio, con límite de peticiones y caché persistente fechada. Conservar mensaje original e interpretación. Analizar METAR y TAF en tres lecturas: síntesis, desglose aeronáutico y texto original; distinguir periodos, tendencias, ausencias y partes caducados. Incorporar pista y componentes de viento. La ficha sigue siendo usable cuando la red falla, sin presentar caché antigua como observación actual.

**Salida:** ficha verificable con partes reales, ejemplos guardados para pruebas y estados de error. Puede desarrollarse en paralelo con las fases 2 y 3 una vez fijado el contrato de la fase 1.

### 5. Interfaz, visual común e integración

Aplicar las convenciones visuales compartidas cuando estén decididas. Construir entrada, buscador de aeropuertos, ficha actual, mapa sinóptico independiente y ruta. El mapa incluirá los productos y niveles de la especificación, presets y capas compatibles; cada capa tendrá unidad, hora, nivel y disponibilidad. La reproducción sincronizará avión, perfil, campo horario y riesgos; el salto de hora cambiará el campo completo. Mantener primera lectura despejada y detalles accesibles sin ocultar método ni parte original. Dar controles semánticos, teclado, foco visible y alternativa de movimiento reducido, además de un diseño utilizable en el tamaño de pantalla de exposición y en ventanas más estrechas.

**Salida:** los tres recorridos completos sobre datos reales preparados, sin pantallas de ejemplo ni resultados estáticos presentados como cálculos.

### 6. Validación y entrega para el concurso

Ejecutar las seis [comprobaciones de aceptación](spec.md#comprobaciones-de-aceptación) como pruebas reproducibles y revisión visual/interactiva. Verificar los cinco pares de ruta destacados en ambos episodios, rutas adicionales incluyendo las largas, perfil triangular, cambio horario, cambios de FL, datos ausentes y caché. Revisar lecturas científicas, atribuciones y escalas de los mapas. Preparar arranque local, paquete de datos, instrucciones breves, tiempo de carga y ensayo sin descarga ERA5; comprobar el comportamiento de METAR/TAF con y sin conexión. El cartel y los vídeos pertenecen a la preparación común posterior.

**Salida:** versión reproducible, demostrable y revisada. Se actualizará la documentación viva con las decisiones efectivas y se retirarán plan y tareas del estado activo cuando concluyan.

## Orden y trabajo simultáneo

La fase 1 fija los contratos. Después pueden avanzar **catálogo/ERA5**, **motor meteorológico** sobre datos piloto y **METAR/TAF** de forma independiente; la interfaz puede montar navegación y estados con esos contratos. La integración final requiere los dos episodios completos, los cálculos contrastados y la identidad visual común. No se da por cumplida una vista con datos simulados cuando la especificación exige datos reales.

## Decisiones durante la ejecución

Si el catálogo válido baja de 700, falta cobertura europea en alguno de los episodios, no se consiguen los campos comprometidos o un índice deja de ser defendible, se documentará la evidencia y se revisará el alcance con el autor antes de sustituir una fuente o una regla sustancial. Las decisiones ordinarias de librería, almacenamiento y rendimiento se registrarán en la documentación técnica del producto.

## Refinamiento de lectura y mapas (24 de septiembre)

La [revisión aprobada](spec.md#revisión-de-lectura-y-mapas-para-públicos-no-expertos) se ejecuta sobre `client/` sin alterar los contratos meteorológicos. El trabajo se organiza en tres frentes independientes: lectura METAR/TAF en resumen y ficha; explorador de aeropuertos; mapa sinóptico y leyendas. La selección de pista, el pie y la coherencia de navegación se integran al reunir las vistas. Las referencias visuales de AeroLab orientan composición y tono, con datos reales y estados verificables.

Primero se aplica una opción cartográfica local, legible y coherente en las vistas existentes; después se contrastan sus límites frente a la alternativa oscura prevista en la especificación. La decisión visual se registra en `docs/decisiones-tecnicas.md`. La aceptación exige compilar el cliente y recorrer las pantallas a anchuras de móvil y escritorio, con teclado y puntero, comprobando los cinco criterios específicos de la revisión. El trabajo temporal de esta sección se compactará cuando concluya el refinamiento.
