# Concepto de la aplicación de briefing meteorológico aeronáutico

Este documento define la experiencia y el contrato de producto buscados para el concurso. Las fórmulas, estructuras de datos y respuestas verificables se concretarán en la especificación posterior. Las fuentes y los métodos ya contrastados se enlazan al final.

## Qué ofrece

Una aplicación para explorar la meteorología relevante para un vuelo en Europa. El visitante parte de una selección sencilla de aeropuertos y ruta, comprende las condiciones de los aeródromos y puede recorrer mapas y perfiles atmosféricos para interpretar lo que ocurre alrededor del trayecto. Una primera lectura guiada deja paso a los datos, métodos y límites de cada interpretación.

La aplicación tiene dos experiencias complementarias con tiempos propios:

- **Aeropuertos en la situación actual:** consulta del METAR y TAF más recientes disponibles para cada aeropuerto, con sus tiempos visibles y tres formas de lectura: síntesis comprensible, desglose aeronáutico y mensaje original. Esta versión no ofrece un historial de partes por aeropuerto.
- **Ruta en un episodio fechado:** exploración de campos meteorológicos reales descargados y procesados antes de la demostración. El episodio puede ser reciente dentro de la disponibilidad de la fuente o histórico para explicar fenómenos de interés. Su fecha aparece durante todo el recorrido.

La selección de aeropuertos puede compartirse entre experiencias, pero los partes actuales no describen la atmósfera del episodio fechado. La aplicación no los presenta como si fueran simultáneos.

## Pregunta que guía la experiencia

> ¿Qué información meteorológica tenemos sobre los aeropuertos y cómo podemos comprender, mediante datos y mapas, las condiciones de un recorrido aéreo europeo?

El resultado debe ayudar a interpretar observaciones, pronósticos y campos atmosféricos, distinguiendo qué describe cada uno y qué no permite concluir.

## Recorrido principal

1. Tras una explicación breve del autor, el visitante selecciona origen y destino entre los aeropuertos del catálogo europeo compartido por todos los episodios, o parte de un caso sugerido. Puede combinar cualquier par distinto del catálogo.
2. Consulta las condiciones actuales de los aeródromos: una primera lectura clara de METAR y evolución del TAF, con el detalle técnico y el texto original accesibles en el mismo contexto.
3. Entra en un episodio fechado y explora la ruta **geodésica** entre los aeropuertos elegidos, con su mapa, perfil vertical y síntesis de fenómenos y riesgos calculables. El trazado indica la trayectoria corta entre dos puntos sobre la Tierra; no afirma reproducir un plan de vuelo real.
4. Abre por separado la **vista sinóptica europea** para estudiar la situación meteorológica del episodio mediante mapas de superficie y de distintos niveles de presión. Empieza por mapas reconocibles y puede combinar capas compatibles o consultar valores detallados sin llenar de controles la primera pantalla.

La demostración principal utiliza campos ya descargados y procesados. No depende de transferir o transformar grandes volúmenes de datos ante el jurado. El origen y la preparación de esos campos son consultables; una muestra pequeña del proceso podría enseñarse aparte si aporta algo a una conversación técnica.

## Tiempo y recorrido del episodio

La ruta muestra su distancia y una duración estimada. La distancia procede del trazado aeronáutico elegido; para la primera versión se supone una velocidad media nominal de **700 km/h**, mantenida a lo largo de toda la ruta. Es una simplificación para situar el avión en el tiempo, no un cálculo de prestaciones de una aeronave concreta. Con la hora de salida seleccionada se obtiene una hora estimada de llegada. La velocidad utilizada se indica junto al tiempo estimado; el método de cálculo queda fuera de la lectura básica y se documenta en el detalle técnico.

La persona puede reproducir, pausar o recorrer manualmente el vuelo. Un marcador de avión avanza por la ruta del mapa y por la posición correspondiente del perfil vertical, ambos sincronizados con la hora simulada. El perfil de vuelo incluye ascenso inicial, crucero a una altitud nominal y descenso final. La altitud de crucero tiene un valor inicial adecuado y puede modificarse en un ajuste avanzado expresado en pies; la pantalla básica no exige configurarla.

El ascenso y el descenso utilizan tasas nominales de **1800 pies/minuto**, con crucero inicial a **30 000 pies de altitud de presión (FL300)**. El ajuste avanzado permite escoger entre FL200 y FL360 en pasos de 1000 pies. La correspondencia con los niveles de presión y las alturas del campo ERA5 se calcula de forma consistente y se documenta en la especificación; no se interpreta FL300 como 30 000 pies geométricos exactos sobre el terreno. Si el trayecto es demasiado corto para alcanzar el crucero elegido, el perfil asciende hasta la cota que permite el tiempo disponible y comienza el descenso, sin inventar un tramo de crucero. Este modelo representa un vuelo ilustrativo, no reproduce las prestaciones de un avión o procedimiento específicos.

El mapa y el perfil utilizan el campo disponible para cada tramo temporal. Cuando la reproducción alcanza la hora del siguiente campo preparado, ambos cambian juntos, sin superponer dos momentos meteorológicos ni disimular el cambio con una transición gradual. La posición del avión continúa avanzando. Permanecen visibles la hora simulada del vuelo y la hora del campo representado. La frecuencia de estos saltos depende de los datos elegidos; no se presupone que todas las fuentes ofrezcan un campo por hora.

Por ejemplo, si una ruta estimada en 1 h 50 min sale a las 18:30 y el episodio tiene campos horarios a las 18:00, 19:00 y 20:00, la reproducción muestra sucesivamente esos tres campos al pasar por las 19:00 y las 20:00. Antes de ofrecer un caso se comprobará que sus campos preparados cubren hasta la llegada estimada. Si no hay un nuevo campo durante el trayecto, el mapa permanece en el disponible; los casos de demostración pueden elegirse para que se aprecie al menos un cambio. La velocidad de reproducción en pantalla puede acelerarse sin cambiar las horas ni los datos que representa.

## Lectura de METAR y TAF

Los tres niveles sirven a personas con distinta familiaridad con la meteorología aeronáutica, sin convertirlos en tres recorridos separados ni obligar a pasar por uno para llegar a otro:

1. **Síntesis:** explica en lenguaje claro qué se observa en el aeropuerto y cómo se prevé que cambien las condiciones durante la validez del TAF. Conserva las horas y evita convertir un pronóstico en una observación.
2. **Desglose aeronáutico:** interpreta los grupos disponibles con sus unidades y significado: dirección, velocidad, variabilidad y rachas de viento; visibilidad y, cuando figure, alcance visual en pista; fenómenos; nubosidad por capas, rangos de cobertura en octas y altura; temperatura, punto de rocío y presión en el METAR. En el TAF muestra los periodos de validez, cambios y condiciones temporales o probabilísticas que aparezcan. Los datos ausentes o no interpretables se indican como tales, sin completarlos por suposición.
3. **Parte original:** ofrece el METAR o TAF codificado íntegro, identificable y fácil de abrir desde las otras lecturas para quien quiera contrastar la interpretación.

La orientación y demás características de una pista proceden de información aeronáutica del aeródromo, no del METAR. Si se muestran junto al viento para dar contexto al piloto, se identifican su fuente y vigencia por separado.

## Propuesta meteorológica de pista

La aplicación propone una cabecera de despegue y otra de llegada a partir de un criterio meteorológico común, comprensible y consultable. Para la situación actual utiliza el viento del METAR reciente de cada aeropuerto y las orientaciones de las pistas del catálogo contrastado. Muestra las componentes de viento de cara o cola y cruzado, y las rachas cuando existan. Entre cabeceras con datos suficientes se prefiere la de mayor componente de viento de cara sostenido; en caso de empate práctico se muestran las alternativas. No se inventa una preferencia entre pistas paralelas, con viento en calma o variable sin dirección útil. Las rachas y la componente cruzada se explican, pero no se aplican límites operativos universales sin tipo de aeronave. El margen de empate y las reglas exactas de grupos especiales se fijarán en la especificación.

En los episodios fechados se ofrece el mismo análisis con el viento cercano a superficie disponible para el aeropuerto y la hora del escenario. La procedencia y resolución del dato quedan consultables en la información técnica, sin ocupar la lectura habitual. Si faltan datos suficientes para elegir una cabecera, se comunica de forma sencilla que no puede determinarse una pista para ese caso.

La pantalla presenta una **selección de pista** clara, acompañada del viento utilizado y las componentes calculadas. El alcance meteorológico de esta función se explica una vez en su contexto y queda consultable, sin repetir «según este criterio meteorológico» en cada resultado. La selección no afirma cuál fue o será la pista en uso: esa decisión también depende de procedimientos, tráfico, ayudas, estado y longitud de pista, tipo de aeronave y otros factores fuera del análisis.

## Criterios para los resultados

- Cada vista indica si muestra una observación, un pronóstico terminal o un campo atmosférico de un episodio fechado. La síntesis y el desglose permanecen contrastables con el parte original.
- Los mapas y perfiles permiten pasar del contexto sinóptico europeo a la lectura de la ruta: una variable y un nivel bien identificados en cada vista, con las mismas horas meteorológicas que gobiernan la reproducción. Se eligen por las preguntas que permiten responder, no por el número de capas disponibles.
- La ruta representa la geodésica entre aeropuertos. Esta versión no calcula aerovías, procedimientos, restricciones temporales del espacio aéreo ni rutas alternativas para evitar fenómenos meteorológicos. Una posible desviación para estudiar cómo cambia la exposición a un riesgo queda como evolución posterior.
- El análisis de riesgos aeronáuticos es una capacidad central del episodio fechado. Se incluirán turbulencia en aire claro, cizalladura y engelamiento mediante [indicadores y escalas documentados](diagnosticos-candidatos.md). Pueden emplearse índices publicados o criterios propios razonados; las severidades propias tendrán fórmula, unidades y umbrales definidos. La corriente en chorro se destacará en el mapa sinóptico como campo de viento en altura, sin convertir su presencia automáticamente en turbulencia. La pantalla ofrecerá una lectura directa y dejará el método accesible sin repetir advertencias en cada resultado. Los trabajos de clase aportan ideas, pero sus fórmulas y umbrales no se heredan por defecto.
- Si no se pueden obtener partes recientes durante la exposición, la aplicación indica el momento de la última consulta o la falta de datos; no hace pasar información guardada por una lectura actual.

## Cobertura y episodios de la primera versión

Los dos episodios iniciales serán el **2 de noviembre de 2023** y el **1 de marzo de 2024**, ambos con campos ERA5 de la jornada UTC y **el mismo ámbito europeo**. Todos los aeropuertos del catálogo y todas las rutas entre ellos podrán examinarse en ambos. La hora de salida se limita a las que permiten completar el trayecto antes del fin de los campos. El mapa europeo de viento en altura y los dos casos Barcelona–Madrid ya han probado partes de estas fechas; las jornadas y la cobertura europeas completas se prepararán durante la construcción.

El catálogo se forma con aeropuertos europeos con **código OACI, nombre, posición y orientación de las dos cabeceras de al menos una pista utilizable** dentro del ámbito preparado. Como regla de inclusión inicial se consideran los aeropuertos grandes y medianos de OurAirports que cumplen esos datos; no se limita a los que emiten METAR o TAF en un instante concreto. León (**LELN**) debe estar incluido. En una comprobación del conjunto de datos del 23 de septiembre de 2026 aparecieron **795 candidatos en 46 países** dentro del rectángulo `30–72° N, 25° O–45° E`; es una estimación de partida, no el catálogo ya validado. Para el concurso se exige **un mínimo de 700 aeropuertos** tras depuración, todos visibles en ambos episodios. La implementación inicial podrá arrancar con un subconjunto y ampliarlo hasta ese contrato antes de la presentación.

El catálogo se depura y versiona una vez para la versión del concurso. Los campos meteorológicos de ambos episodios se preparan para cubrir **todos los aeropuertos admitidos y las geodésicas entre cualquier par**, con margen para interpolar en la malla. No hay catálogo diferente por fecha. Barcelona–Madrid, Barcelona–París, Barcelona–Londres, Londres–Varsovia y una ruta con León son ejemplos que deberán poder elegirse, sin limitar la selección a ellos.

La ficha aeroportuaria actual se ofrece a todos los aeropuertos del catálogo. Se consulta el METAR y TAF más reciente que la fuente tenga para cada uno; si no existe alguno de ellos en ese momento, se muestra «sin parte disponible» con la hora de la última consulta. No se promete que toda estación emita siempre ambos productos. El origen, destino y la fecha elegidos se conservan al pasar de la ficha actual al episodio, pero las horas y los datos de ambas experiencias permanecen separados.

Los datos de pistas parten de [OurAirports](https://ourairports.com/data/) para el catálogo general: identificador de cabecera, orientación verdadera, estado de cierre del conjunto y aeropuerto. Se contrastarán los aeropuertos de los casos sugeridos con el AIP nacional correspondiente. Una cabecera sin orientación fiable o que figure cerrada no participa en la propuesta. Si no quedan pistas utilizables o no hay información de viento, se indica simplemente que no hay selección de pista disponible. Con viento en calma o variable sin dirección útil se muestran las cabeceras disponibles como alternativas sin destacar una. En el episodio fechado la propuesta se calcula con el viento a 10 m del campo de esa hora; representa una simulación sobre las pistas documentadas para el prototipo, no una reconstrucción de la pista realmente usada en 2023 o 2024.

## Vistas y lectura del episodio

La primera vista del episodio reúne **ruta en mapa, distancia, duración y horas**, una lectura breve de los fenómenos encontrados y un **perfil vertical** vinculado al marcador del avión. Mapa y perfil muestran una sola hora meteorológica a la vez y cambian juntos al cruzar un nuevo campo horario. Se puede reproducir, pausar o arrastrar la posición; la hora simulada, el campo representado y la altitud del avión permanecen localizables.

La **vista sinóptica** tiene su propio mapa europeo, independiente del mapa de ruta. Ofrece productos de superficie —presión reducida al nivel del mar, viento a 10 m, temperatura a 2 m, nubosidad y precipitación horaria— y de altura: temperatura, viento, humedad y geopotencial en niveles seleccionados, entre ellos **850, 700, 500, 350, 300 y 250 hPa**. Incluye mapas compuestos legibles, como presión e isobaras con viento superficial, temperatura y viento a 850 hPa, geopotencial y temperatura a 500 hPa, y viento a 350/250 hPa para observar el chorro. Tras elegir un producto puede cambiar la variable, el nivel y capas compatibles, sin superponer indiscriminadamente todas las variables. Se ven nivel, unidad, escala, fecha y hora. El mapa de ruta mantiene su lectura de corredor y riesgos sin absorber todo este catálogo sinóptico.

Los tres riesgos acordados se muestran sobre la ruta y el perfil donde haya dato suficiente, con escala **sin señal / bajo / medio / alto** y una explicación breve por fenómeno. La vista inicial destaca el tramo y la fase de vuelo, sin declarar una conclusión global de seguridad. El método, los umbrales y los datos de procedencia quedan accesibles en el detalle. El viento intenso del chorro se muestra como campo físico; no se traduce automáticamente a riesgo de turbulencia.

Si faltan campos para todo el intervalo salida–llegada, esa hora de partida no se ofrece o se indica que no hay datos para completar el vuelo. Si una variable o un indicador falta en una zona concreta, el tramo afectado se muestra **sin dato**, no como «sin riesgo». Si hay una combinación discordante de variables para engelamiento, se muestra «no evaluable» para ese tramo. Los niveles por debajo del terreno no se dibujan. No se sustituyen mapas de un episodio por datos actuales ni se rellenan horas meteorológicas no preparadas.

## Alcance y evolución

La primera presentación se centra en Europa con los dos episodios preparados. [ERA5](fuentes-candidatas.md) es la base aceptada para ellos. CERRA y los datos WRF del trabajo docente quedan como alternativas si aparece una necesidad concreta que ERA5 no sostenga.

Procesar pronósticos recientes de modelos como ECMWF IFS o ICON-EU es técnicamente plausible en una evolución futura. Habrá que adaptar sus variables, unidades, niveles, mallas y tiempos, y comprobar la actualización y la calidad de la información antes de ofrecer un briefing de ruta referido a una salida próxima. La experiencia del concurso no promete todavía esa capacidad.

La [especificación de SkyBrief](spec.md) concreta los comportamientos verificables de este contrato. El inventario final de aeropuertos y las dos jornadas europeas se validarán durante la construcción. Los [tres indicadores](diagnosticos-candidatos.md) ya tienen un primer método contrastado; el piloto anterior con aerovía se conserva como antecedente, pero sus distancias y resultados no se trasladan sin recalcular a la nueva geodésica y al perfil nominal del producto.

## Referencias para concretarla

- [Fuentes de datos candidatas](fuentes-candidatas.md)
- [Mapas y diagnósticos aeronáuticos candidatos](diagnosticos-candidatos.md)
- [Antecedentes de la asignatura: METAR](../../metar-stall/)
- [Antecedentes de la asignatura: mapas y riesgos](../../simulador-riesgos-aeronauticos/)
- [Principios compartidos del concurso](../../concurso-prototipos-eiiia-2026/docs/constitucion.md)
- [Dirección visual compartida y referencias iniciales](../../concurso-prototipos-eiiia-2026/docs/identidad.md)
