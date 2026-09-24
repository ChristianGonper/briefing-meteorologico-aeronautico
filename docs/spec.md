# Especificación de SkyBrief para el concurso

**Estado:** aprobada por el autor el 23 de septiembre de 2026. Esta especificación concreta el [concepto de producto](concepto-aplicacion.md) y es la base del [plan](plan.md) y las [tareas](tasks.md). El lenguaje visual compartido de AeroLab se cerrará antes de implementar las pantallas finales.

**Revisión de experiencia y lenguaje visual (24 de septiembre de 2026):** aprobada para ejecución por el autor. La sección «Revisión de lectura y mapas» concreta los ajustes de presentación de las pantallas actuales; conserva los contratos científicos y de datos anteriores.

## Resultado esperado

SkyBrief permite consultar el METAR y TAF más recientes disponibles de un aeropuerto europeo, explorar dos episodios ERA5 fechados en un **mapa sinóptico europeo** y recorrer en cada episodio la **geodésica entre dos aeropuertos** con perfil de vuelo y tres indicadores meteorológicos. La primera lectura se entiende con una explicación breve del autor; las variables, unidades, partes originales, fuentes y métodos permanecen accesibles.

El METAR/TAF actual y los episodios fechados tienen relojes propios. Una selección de aeropuertos puede compartirse entre vistas, pero ningún parte actual se representa como observación del episodio histórico.

## Datos comunes y alcance

### Catálogo de aeropuertos

- El catálogo de la versión del concurso es **único para ambos episodios**. Cada aeropuerto contiene nombre, código OACI de cuatro letras, país, coordenadas, elevación y al menos una pista no marcada como cerrada con identificador y orientación verdadera de ambas cabeceras. León (**LELN**) es obligatorio.
- La base candidata procede de [OurAirports](https://ourairports.com/data/), con aeropuertos `large_airport` y `medium_airport` del continente `EU` dentro de `30–72° N, 25° O–45° E`, más la depuración de códigos, nombres, coordenadas y pistas. La instantánea consultada el 23 de septiembre de 2026 produjo **795 candidatos**; el catálogo final versionado debe contener **al menos 700**. Se incluyen todos los candidatos válidos, no sólo los primeros 700. Los casos destacados se contrastan con sus AIP cuando corresponda.
- Antes de publicar el catálogo se verifica que **cada aeropuerto, cada geodésica entre dos miembros y sus vecinos de interpolación** quedan dentro de los campos preparados de **ambos** episodios. Un aeropuerto sólo entra si satisface la regla en las dos fechas; el usuario no encuentra un catálogo distinto al cambiar de episodio.
- El selector encuentra por código OACI, nombre o ciudad y distingue aeropuertos con nombres parecidos. Permite buscar y elegir cualquier par distinto del catálogo; Barcelona–Madrid, Barcelona–París, Barcelona–Londres, Londres–Varsovia y una ruta que parta de León quedan como comprobaciones visibles, sin ser una lista cerrada. 

### Episodios y campos

| Episodio | Región y tiempo exigidos | Uso de demostración |
|---|---|---|
| 2 de noviembre de 2023 | Ámbito europeo suficiente para todo el catálogo y sus rutas; campos horarios de 00:00 a 23:00 UTC | Viento intenso y corriente en chorro; rutas y riesgos. |
| 1 de marzo de 2024 | **El mismo ámbito y catálogo europeos**, con campos horarios de 00:00 a 23:00 UTC | Contraste de temperatura, humedad y engelamiento; cualquier ruta del catálogo. |

Los datos se descargan y preparan antes de la exposición. El paquete local contiene las variables de altura comprobadas en el [piloto](fuentes-candidatas.md#base-era5-contrastada-para-el-recorrido): `u`, `v`, geopotencial, temperatura, humedad relativa y agua líquida nubosa específica en los **23 niveles de 1000 a 200 hPa**. En superficie contiene `u` y `v` a 10 m y presión superficial para el perfil y la pista, además de presión media reducida al nivel del mar, temperatura a 2 m, nubosidad total y precipitación horaria para el explorador sinóptico. Cada campo conserva fecha, hora, variable, unidad, nivel y fuente. La precipitación se representa como **acumulación de la hora que termina en la hora indicada**, no como un valor instantáneo.

La preparación valida integridad, horas, unidades, cobertura, rangos y presencia de las variables obligatorias antes de habilitar un episodio. La interfaz lee productos ya preparados; no necesita descargar o procesar los archivos voluminosos durante la demostración. El uso de la vista actual puede requerir red, pero las dos vistas históricas deben funcionar con sus datos locales.

## Vistas y recorrido

### Selección y entrada

La entrada presenta las tres tareas: **aeropuertos actuales**, **mapa sinóptico** y **ruta de un episodio**. Hay ejemplos sugeridos para comenzar en pocos pasos, y los selectores de aeropuerto, episodio y hora permiten cambiar el caso sin reconstruir la pantalla. El estado de origen y destino se conserva al pasar entre fichas y ruta; el episodio seleccionado se conserva entre mapa sinóptico y ruta. Las dos vistas históricas muestran siempre su fecha. La hora del mapa sinóptico puede explorarse independientemente de la posición de reproducción de la ruta.

### Aeropuerto actual: METAR y TAF

- Para el aeropuerto elegido se obtiene el METAR y el TAF **más recientes que la fuente entregue**. Se ven la hora de observación del METAR, la emisión y validez del TAF y el momento de consulta. Un TAF fuera de su periodo se identifica como tal, no se presenta como pronóstico vigente.
- La fuente inicial de partes es la [Data API de Aviation Weather Center](https://aviationweather.gov/data/api/). La aplicación consulta por un servicio propio que limita y almacena peticiones; el navegador no dependerá de acceso directo a la API. Se conserva el texto original recibido junto a los campos interpretados.
- La **síntesis** expresa observación y evolución prevista en español claro; el **desglose aeronáutico** muestra los grupos presentes con unidades y significado; el **mensaje original** se abre sin salir de la ficha. La interpretación no inventa grupos ausentes y el código original permite contrastarla. Viento, visibilidad/RVR, fenómenos, nubosidad por capas y octas, temperaturas y presión tienen sitio en el desglose cuando existan. En TAF se distinguen periodos, cambios, condiciones temporales y probabilísticas.
- Si falta uno de los dos partes, se conserva el otro y se muestra «sin parte disponible» para el ausente. Si falla la consulta en directo y existe caché, se muestra el último mensaje guardado con su fecha y la hora de la última consulta; sin caché se informa de la falta de datos. No aparece como información recién observada si es antigua.
- La ficha muestra cabeceras y orientaciones de pista del catálogo y una **selección meteorológica** cuando el viento permite calcularla. No se presenta la selección como pista operativa del aeropuerto.

### Mapa sinóptico europeo

Esta vista es **independiente de la vista de ruta**. Su propósito es examinar la situación general del episodio a una hora y un nivel, con mapa, leyenda, unidades y escala. La primera lectura ofrece productos compuestos reconocibles; el control avanzado deja escoger **una base coloreada** y activar o quitar por separado capas compatibles de contornos y vectores. Se puede combinar más de una lectura sin poner dos rellenos opacos sobre el mismo mapa. Una capa de altura utiliza el mismo nivel y hora que la base salvo que el producto compuesto indique explícitamente otro nivel. Nunca se mezclan horas meteorológicas en el mismo mapa.

| Familia | Productos visibles en la primera versión | Lectura disponible |
|---|---|---|
| Superficie | Presión media al nivel del mar con isobaras; viento a 10 m; temperatura a 2 m; nubosidad total; precipitación de la última hora. | Presión + viento; presión + nubosidad; temperatura; precipitación. |
| Atmósfera baja y media | Temperatura, viento, humedad relativa y geopotencial en niveles preparados, con accesos directos a **850, 700 y 500 hPa**. | Temperatura + viento a 850; humedad + viento a 700; geopotencial + temperatura o viento a 500. |
| Atmósfera alta | Viento, temperatura, humedad relativa y geopotencial en niveles preparados, con accesos directos a **350, 300, 250 y 200 hPa**. | Viento + temperatura a 350; viento a 300/250/200 y contorno de velocidad para reconocer el chorro. |

El explorador permite elegir, entre los **23 niveles descargados**, un campo base de viento, temperatura, humedad relativa o geopotencial; puede añadir vectores de viento y contornos de temperatura/geopotencial del **mismo nivel**, cuando la combinación tenga lectura clara. Cada capa tiene su propio control de visibilidad y leyenda. En superficie permite isobaras y viento a 10 m sobre una base compatible. El agua líquida nubosa queda accesible en el detalle técnico para relacionarla con el engelamiento. El selector muestra qué capas están disponibles y por qué falta alguna. Al inspeccionar un punto del mapa se ven valores, unidades, nivel y hora. La corriente en chorro es una lectura de viento, no una categoría automática de turbulencia.

No se incluyen en esta versión diagnósticos automáticos de frentes, centros de presión, vaguadas o tormentas. Las isobaras y los contornos de geopotencial sí permiten que el autor explique esas estructuras a partir del mapa sin atribuir al software una detección que no se ha contrastado.

### Ruta y perfil del episodio

- La ruta sigue la **geodésica WGS84 más corta** entre las coordenadas de los dos aeropuertos. Se dibuja con suficiente densidad para reflejar la curvatura en el mapa; la evaluación meteorológica muestrea el trayecto con separación máxima de **5 km**, ajustando el último tramo. Se muestra la distancia geodésica y una duración estimada con velocidad media fija de **700 km/h**, así como salida y llegada en UTC. No aparecen nombres de aerovía ni puntos de ruta inventados.
- La hora de salida puede elegirse entre las que dejan el vuelo completo dentro de la jornada del episodio. Si el trayecto acaba después del último campo disponible, esa salida no se ofrece; el control explica que faltan horas para completar el vuelo. Una ruta larga no obliga a descargar datos en directo.
- La reproducción mueve un avión sobre la ruta y un marcador por el perfil, con controles de reproducir, pausar y desplazarse manualmente. La posición avanza continuamente según la velocidad nominal. El campo meteorológico visible es el último horario disponible a la hora simulada y **salta a la hora siguiente** cuando ésta se alcanza; mapa, perfil y riesgos se sincronizan sin interpolación temporal ni mezcla visual de dos horas. Se ven la hora simulada del avión y la hora del campo.
- El perfil usa crucero inicial **FL300**; el ajuste avanzado admite **FL200–FL360** en incrementos de 1000 pies. Ascenso y descenso nominales: **1800 pies/minuto**. El nivel de vuelo se interpreta como altitud de presión respecto a la atmósfera estándar; para situarlo en el campo se relaciona con presión y geopotencial ERA5. La geometría empieza y acaba en la elevación documentada de los aeropuertos. Si la duración no permite alcanzar el crucero, se representa un perfil triangular con la cota máxima alcanzable y sin crucero ficticio. Los niveles bajo el terreno se excluyen.
- El perfil y el mapa de ruta muestran altura/posición, temperatura y viento a lo largo del vuelo y los tres indicadores en sus ámbitos. La lectura inicial indica **dónde** aparece cada fenómeno y en qué fase; el detalle permite ver valores, unidades, fórmula y variables. Las categorías son `sin señal / bajo / medio / alto`, además de `sin dato` o `no evaluable` cuando corresponde. No se produce un veredicto único de seguridad para toda la ruta.
- El cálculo de indicadores toma el [método interno contrastado](../datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md): **Ellrod1** para turbulencia en aire claro por encima de 500 hPa, **gradiente vectorial vertical de viento** en ascenso/descenso bajo 5000 m y **potencial de engelamiento** basado en temperatura, humedad y agua líquida. Conserva sus ecuaciones, ámbitos y cortes documentados; se recalculan los resultados sobre la geodésica y el perfil de esta versión, sin copiar los valores del piloto N975. El chorro sigue siendo una capa de viento independiente.
- Antes de fijar resultados destacados, se contrastan ambos episodios y varias rutas/alturas con las mismas escalas. Si una combinación de malla, perfil y método produce una interpretación incoherente, se corrige y documenta el método de forma general; no se reajustan umbrales para fabricar una categoría llamativa en cada ruta.

### Selección meteorológica de pista

Se aplica la misma regla a los aeropuertos de la ficha actual y a origen/destino del episodio. La primera usa viento METAR y la segunda viento ERA5 a 10 m para la hora representada. Para cada cabecera abierta y con orientación verdadera válida se calculan componente de cara/cola y componente cruzada a partir de dirección y velocidad sostenida del viento; si hay racha en METAR, se muestran sus componentes aparte. Entre cabeceras evaluables se prefiere la de **mayor componente de viento de cara**. Diferencias de hasta **2 kt** en dicha componente se tratan como empate y se muestran las alternativas, incluidas las paralelas. Con viento en calma (`≤2 kt`) o dirección `VRB` sin valor utilizable se muestran las cabeceras disponibles sin destacar una. Sin viento o pistas válidas se muestra que no puede determinarse una selección. La regla no aplica umbrales universales de viento cruzado o cola ni asegura cuál sería la pista asignada por la torre.

## Interpolación, procedencia y ausencia de datos

- Cada muestra del trayecto utiliza las celdas vecinas del campo ERA5 para interpolar espacialmente viento, temperatura, humedad y otras variables necesarias. En vertical se usan niveles válidos que encierran la posición del avión; presión y geopotencial mantienen una correspondencia física explícita. Se excluyen los niveles bajo superficie según presión superficial, como en el [piloto](../datos-piloto/era5/barcelona-madrid-2024-03-01/metodo-indicadores.md). No se extrapola un valor fuera del ámbito cubierto.
- La capa de superficie sólo aporta las variables disponibles allí (viento a 10 m, temperatura a 2 m y presión superficial). La humedad, el agua líquida nubosa y la deformación no se rellenan con valores copiados o constantes: cualquier indicador que las necesite queda `sin dato` en ese tramo. La altitud de presión del perfil y su presión ISA se conservan; si una muestra se sitúa por debajo de la superficie ERA5 y se evalúa en la presión superficial, la respuesta distingue la presión solicitada de la efectivamente evaluada e indica el recorte.
- Un campo faltante afecta sólo al mapa o cálculo que lo necesita. `Sin dato` significa que no se pudo evaluar; `sin señal` significa que sí se evaluó y el indicador quedó bajo su primer umbral. La combinación discordante de humedad y líquido modelado deja el potencial de engelamiento **no evaluable** en ese tramo.
- La interfaz habitual indica qué se está viendo y cuándo. Una ficha de detalle reúne fuente, variables, nivel, resolución, unidades, reglas de interpolación, umbrales y límites. Se muestra una explicación general del alcance del reanálisis en el contexto del episodio, sin repetir advertencias en cada tarjeta.
- Las fuentes y la versión del catálogo quedan registradas con los datos preparados. La atribución de Copernicus/ERA5 y OurAirports se conserva donde corresponda.

## Revisión de lectura y mapas para públicos no expertos

Las referencias de composición son [resumen meteorológico](../../concurso-prototipos-eiiia-2026/docs/referencias-visuales/resumen-meteorologico-v2.png), [detalle de aeropuerto](../../concurso-prototipos-eiiia-2026/docs/referencias-visuales/detalle-meteorologico-propuesta.png), [mapa sinóptico](../../concurso-prototipos-eiiia-2026/docs/referencias-visuales/mapa-sinoptico-propuesta.png) y [episodio fechado](../../concurso-prototipos-eiiia-2026/docs/referencias-visuales/episodio-fechado-propuesta.png). Sus datos y rótulos ilustrativos no se usan como resultados reales. Los ajustes pedidos en esta revisión prevalecen sobre las imágenes cuando difieren.

### Resumen y ficha de aeropuerto

- El resumen muestra para origen y destino nombre y OACI, una lectura breve de **lo observado** (METAR) y **lo previsto** (TAF), con la hora o periodo propio de cada parte. Usa lenguaje cotidiano, frases cortas y, sólo cuando la fuente lo sostenga, un icono como apoyo. Evita jerga sin explicación, conclusiones de seguridad y estados visuales que sugieran que un parte antiguo es actual. No muestra las imágenes de aeropuerto ni repite grupos, código original o mensajes en desplegables. Cada tarjeta ofrece un acceso claro a su ficha.
- La ficha abre con una lectura breve distinta del resumen de ruta, centrada en ese aeropuerto. Debajo ofrece tres modos inequívocos para cada parte: **Resumen**, **Detalle aeronáutico** y **Código original**. El primero resume las condiciones sin volcar la síntesis extensa del servicio; el segundo organiza los grupos disponibles por concepto, valor interpretado, unidad y periodo cuando corresponda, sin anteponer códigos ni repetir un párrafo completo; el tercero conserva literalmente el mensaje original. En TAF, los cambios se presentan como periodos ordenados, con tipo de cambio y horas. No se deducen valores que el parte o el intérprete no proporcionen.
- Una misma información tiene un lugar principal en cada nivel. El resumen no abre otro desglose técnico; la ficha no repite la síntesis encima de los campos ni duplica la cronología del TAF. Cuando falta un parte, su espacio indica claramente la ausencia sin ocultar el otro.
- Se retira la etiqueta visible «Desde caché» y cualquier explicación del mecanismo de almacenamiento. Si se sirve un parte guardado tras un fallo de consulta, se conserva la **hora real de observación o emisión**, la **última consulta** y una indicación comprensible de antigüedad, por ejemplo «Última información disponible del …». No se usa un indicador de actualidad para datos cuya vigencia no puede confirmarse. La procedencia técnica puede consultarse en metodología.

### Selección de pista

- Se mantiene el cálculo meteorológico vigente y sus datos trazables. La presentación principal muestra cabecera o alternativas, dirección e intensidad del viento, componente de cara o de cola y cruzada con unidades. Suprime la insignia «Criterio meteorológico», el texto repetido de «sugerencia» y «a favor» como coletilla de la componente de cara. El estado de empate se expresa como «Cabeceras similares con este viento» y enumera las alternativas, sin explicar en la tarjeta el umbral de 2 kt. Calma, viento variable o falta de datos tienen estados propios; ninguno destaca una cabecera cuando la regla no permite elegirla.
- El diagrama usa un espacio horizontal amplio: pista alargada, cabeceras legibles y flecha de viento mayor, separada de la pista y sin recortes. Dirección de flecha y orientación coinciden con los números mostrados. En tamaño móvil, la información esencial sigue legible sin desplazamiento horizontal. La regla de comparación, el empate de hasta 2 kt y el límite de que no representa una asignación operativa permanecen en el detalle metodológico, una sola vez.

### Mapas y orientación

- El mapa de aeropuertos elimina la sección «Aeropuertos destacados». Conserva la búsqueda en todo el catálogo y permite **ampliar**, acercar, alejar, desplazar y restablecer la extensión europea, mediante controles visibles, teclado y gestos de puntero/táctiles. El modo ampliado mantiene búsqueda, selección y contexto. La densidad de marcadores cambia con la escala o se agrupa para evitar que las zonas concurridas tapen el mapa; buscar un aeropuerto siempre permite localizarlo y abrir su ficha.
- El mapa completo del episodio muestra por defecto la ruta superpuesta si hay origen y destino válidos, con controles para ocultarla o volver a mostrarla. Al abrirlo desde el resumen, mantiene esos aeropuertos y los encuadra; informa mientras calcula la ruta y si no puede dibujarla. El mapa sinóptico continúa utilizable sin ruta. Las capas y la ruta no mezclan horas ni convierten el episodio histórico en meteorología actual.
- Mapas y perfil muestran nombre de variable, hora, nivel, unidad y leyenda de forma legible. La leyenda se adapta al ancho disponible y no invade controles ni queda cortada; en móvil puede ocupar una franja bajo el mapa. La escala geográfica se distingue de la escala de color y responde al zoom. Contornos, vectores y ruta tienen contraste suficiente sobre fondos claros y oscuros; los valores y colores conservan significado meteorológico coherente.
- Antes de fijar una cartografía nueva se comparan dos direcciones con los mismos datos y pantallas: **base vectorial sobria** con costas, fronteras y etiquetas discretas; **base meteorológica oscura** que haga destacar campos, vectores y ruta. Se comprueban legibilidad de datos, contraste, rendimiento, uso local sin descarga durante la demostración y atribuciones/licencias. La opción elegida se aplica de forma coherente a mapa de aeropuertos, mapa sinóptico y miniatura de ruta; se documenta la decisión. No se incorpora un servicio externo de teselas que impida la demostración local.

### Marco visual y recorrido

- La primera pantalla prioriza la lectura humana y una acción siguiente reconocible: abrir una ficha o explorar la ruta. Cada vista señala con claridad si presenta **condiciones actuales** o un **episodio fechado**. Los controles avanzados quedan accesibles sin ocupar la lectura inicial. Color, tipografía, espacios e iconos siguen la identidad compartida de AeroLab, pero diferencian mejor las tres tareas.
- El pie se reduce a identidad del producto y un acceso a fuentes y método. Los créditos científicos y cartográficos exigidos siguen en un lugar accesible y conforme a sus condiciones; el pie no enumera herramientas, instituciones o socios del concurso como texto promocional.
- La revisión visual se comprueba en escritorio y móvil con casos de parte completo, ausencia, información guardada, rutas cortas y largas, mapa sin ruta y mapa con ruta. Se verifica interacción con ratón, teclado y tacto, foco al abrir/cerrar la ampliación, legibilidad de leyendas y ausencia de desbordamiento.

### Mejoras de experiencia para valorar en esta revisión

1. Una frase de orientación junto a cada mapa explica qué variable se ve y cómo leer los colores; se actualiza con el producto elegido y no interpreta fenómenos que los datos no diagnostican.
2. La selección hecha por el usuario —aeropuertos, episodio, hora y capas— permanece al cambiar de vista, con una acción visible para recuperar una extensión o configuración útil.
3. Los estados de carga, ausencia y fallo indican qué dato falta y qué puede hacerse a continuación, sin bloquear el resto de la pantalla.
4. El perfil de ruta conecta visualmente su posición con la del mapa para que una persona nueva entienda dónde está mirando al recorrer el vuelo.

### Aceptación específica de esta revisión

1. En el resumen no aparecen insignias de aeropuerto, grupos ni código METAR/TAF duplicados; ambas tarjetas se comprenden sin conocer abreviaturas aeronáuticas y llevan a fichas que sí ofrecen campos y mensaje original.
2. La ficha presenta contenidos realmente distintos en «Resumen», «Detalle aeronáutico» y «Código original» para METAR y TAF. Los periodos TAF, horas, unidades, ausencias y antigüedad se leen correctamente.
3. La tarjeta de pista carece de las frases retiradas, muestra alternativas sin exponer la regla del empate y su diagrama se lee en escritorio y móvil sin recortes.
4. El mapa de aeropuertos se amplía y navega; la búsqueda localiza cualquier elemento del catálogo. Un mapa completo abierto con ruta válida la muestra de inicio y permite ocultarla; sin ruta, el mapa sigue operativo.
5. Las leyendas y controles no se desbordan entre 320 px y escritorio. La opción cartográfica elegida funciona localmente, conserva atribuciones y permite distinguir costa, datos, vectores y ruta.

## Comprobaciones de aceptación

1. Los dos episodios ofrecen **el mismo catálogo final de al menos 700 aeropuertos**, incluido LELN, con nombre, OACI, posición y cabeceras orientadas. Cualquier par distinto se representa como geodésica y dispone de muestras meteorológicas en ambos episodios durante todas las horas de salida que la aplicación habilita.
2. Barcelona–Madrid, Barcelona–París, Barcelona–Londres, Londres–Varsovia y León–Madrid pueden seleccionarse en **ambos** episodios; la duración, las horas y el perfil se recalculan a partir de cada geodésica. El paquete local funciona sin descargar ERA5 ante el jurado.
3. La ficha de un aeropuerto permite comparar síntesis, desglose y parte METAR/TAF original, con tiempos correctos y tratamiento claro de ausencia o caché. La selección de pista muestra viento y componentes o alternativas justificadas.
4. La vista sinóptica europea es navegable **sin crear una ruta** y permite superficie, 850, 700, 500, 350, 300, 250 y 200 hPa, con presets y capas compatibles. Presión, temperatura, viento, humedad, nubosidad y precipitación muestran unidades, nivel y hora; la precipitación indica su periodo.
5. La ruta reproduce de forma sincronizada avión, campo horario, perfil y riesgos; al cruzar una hora meteorológica cambia el campo sin mezclar instantes. Una ruta corta adopta perfil triangular. Cambiar FL altera muestras y resultados según los datos, sin reutilizar conclusiones del piloto.
6. Los tres indicadores conservan método y categorías reproducibles. Donde falta un dato o hay incoherencia de engelamiento, el resultado no aparece como ausencia de riesgo. El mapa del chorro no se etiqueta como turbulencia.

## Fuera de esta versión

No se reconstruyen aerovías, SID/STAR, restricciones del espacio aéreo, una ruta realmente volada, la pista operativa histórica ni un vuelo en directo con pronósticos tridimensionales actuales. No hay historial de METAR/TAF por aeropuerto ni cálculo de alternativas para evitar riesgos. Las pantallas del concurso no necesitan mensajes de descargo repetidos: el significado, fecha, procedencia y alcance de cada producto quedan explicados en sus lugares naturales.

## Documentos de apoyo

- [Concepto aprobado con los cambios solicitados](concepto-aplicacion.md)
- [Fuentes y prueba de ERA5](fuentes-candidatas.md)
- [Riesgos e indicadores](diagnosticos-candidatos.md)
- [Antecedente del simulador docente](../../simulador-riesgos-aeronauticos/docs/estado_actual.md)
- [Principios compartidos del concurso](../../concurso-prototipos-eiiia-2026/docs/constitucion.md)
