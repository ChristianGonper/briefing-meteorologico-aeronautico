# Visión del briefing meteorológico aeronáutico

## Promesa

Una aplicación moderna y accesible que permite comprender cómo evoluciona la meteorología alrededor de una ruta aérea europea. Organiza información técnicamente rica como un briefing progresivo y permite profundizar después en mapas y herramientas científicas.

No busca impresionar por cantidad de controles, sino hacer visible una cadena de razonamiento respaldada por datos, física y decisiones justificadas.

## Público

El público principal es el jurado del concurso, formado por personas con base de ingeniería y física. También debe resultar valiosa para estudiantes de meteorología y aeronáutica y para personas del sector. La primera capa será clara sin simplificar de manera engañosa; las capas avanzadas conservarán precisión y vocabulario técnico.

El alcance de demostración se explicará una vez, sin llenar la interfaz de descargos repetitivos.

## Experiencias complementarias

### Situación actual

El usuario podrá consultar METAR y TAF actuales de un catálogo curado de aeropuertos europeos con tráfico internacional:

- mapa con aeropuertos;
- búsqueda por nombre o código ICAO;
- selección libre de cualquier aeropuerto incluido;
- origen y destino resaltados cuando exista una ruta;
- interpretación narrativa antes que código en bruto;
- orientación y representación del viento cuando aporte comprensión;
- mensaje original y desglose por grupos como profundidad opcional;
- evolución del TAF presentada de forma visual y comprensible, no como una exposición inicial de etiquetas crudas.

La fuente principal prevista es la API de Aviation Weather Center de NOAA. El contrato, tolerancia a fallos y cualquier uso de caché o snapshots se decidirán en una spec posterior; no están prefijados.

### Escenario meteorológico fechado

El usuario conservará origen y destino y pasará a un escenario precargado, con su fecha y hora visibles. Estos escenarios no se presentarán como datos en directo.

La experiencia explicará que los campos tridimensionales se preparan como episodios por su volumen y procesamiento, mientras que METAR y TAF sí se consultan como información actual. Esta distinción no los convierte en aplicaciones separadas ni permite mezclar sus tiempos.

La base abierta principal será ERA5. Podrán utilizarse datos WRF durante el desarrollo y, sujeto al permiso correspondiente, valorar su presencia final. Se prepararán inicialmente tres episodios de 12–24 horas:

1. un caso sencillo que facilite entender el recorrido;
2. un caso con borrasca, frente y viento apreciables;
3. un caso útil para explicar un riesgo aeronáutico.

El usuario elegirá el momento meteorológico. La procedencia y transformaciones se conservarán de forma trazable.

## Recorrido principal del briefing

Tras seleccionar ruta, fecha, hora y nivel de crucero, la aplicación guiará por:

1. situación general europea;
2. condiciones de salida;
3. entorno meteorológico de la ruta;
4. condiciones de crucero;
5. perfil vertical del vuelo;
6. condiciones de llegada;
7. síntesis de exposición y riesgos.

Podrán omitirse pasos que no aporten a un episodio. La velocidad y el perfil vertical tendrán valores sensatos; sólo se expondrán como ajustes avanzados si producen un cambio explicable y útil.

## Escalas enlazadas

- **Europa:** contexto sinóptico.
- **Corredor de ruta:** fenómeno alrededor del trayecto, con extensión adaptada a la ruta y a la resolución disponible.
- **Aeropuerto:** condiciones de la celda o región representativa próxima al aeródromo.

La aplicación podrá relacionar una vista en planta con el perfil del vuelo, sin fijar todavía su composición visual.

## Profundidad progresiva

La información se distribuirá en tres niveles:

- **Briefing:** pocas vistas justificadas en cada paso.
- **Revelación técnica:** una secuencia breve que muestre la profundidad tras la explicación principal.
- **Explorador:** catálogo amplio de mapas, horas, niveles y capas para usuarios con conocimientos.

El explorador partirá de productos o presets cartográficos científicamente coherentes y permitirá personalización avanzada. Las familias previstas son situación general, humedad y nubosidad, tiempo significativo y vuelo. Cada producto sólo entrará en una spec cuando estén definidos su origen, unidad, transformación, significado y limitaciones.

## Elementos avanzados

- Skew-T y hodógrafo refinados, integrados como herramientas contextuales al seleccionar un punto.
- Galería o consulta de productos científicos como revelación avanzada, no como área principal.
- Vista integrada de aeropuerto con representación, pistas y componentes del viento.
- Mapas del entorno europeo y del corredor, no sólo indicadores sobre una línea de ruta.
- Presets de mapas que tenga sentido interpretar conjuntamente y selección manual para usuarios expertos.

## Centros de acción

En la mayoría de los casos, la interpretación de anticiclones y borrascas se realizará oralmente durante la demostración. Un subconjunto pequeño de horas tendrá anotaciones `A` y `B` preparadas manualmente para enseñar esa posibilidad. No se implementará inicialmente una detección automática ni se forzará un algoritmo impreciso.

## Riesgos y ciencia futura

Los riesgos y parámetros aeronáuticos se reconstruirán desde sus fundamentos. Ningún riesgo actual queda aprobado por aparecer en el proyecto anterior. Cada uno requerirá bibliografía real, definición operativa, variables disponibles, unidades, limitaciones y una evaluación explícita de lo que la resolución de los datos permite afirmar.

Una ampliación futura podrá comparar campos modelados con METAR históricos, especialmente para fenómenos que la rejilla no represente bien. No forma parte de la primera versión.

## Fuera de las decisiones actuales

No están decididos todavía el stack, la arquitectura, el catálogo final de aeropuertos, las variables y niveles definitivos, la resolución, los riesgos concretos, la estrategia offline, el copy, el diseño de pantallas ni el nombre comercial.
