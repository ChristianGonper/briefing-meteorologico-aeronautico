# Concepto de SkyBrief

SkyBrief es una aplicación para comprender el tiempo en aeropuertos europeos y examinar qué condiciones meteorológicas aparecen a lo largo de un vuelo ilustrativo. Se presenta en el concurso como una herramienta completa: una primera lectura clara permite empezar enseguida y el detalle técnico queda disponible para quien quiera profundizar.

La [especificación](spec.md) fija el catálogo, los episodios, los datos, los cálculos y los comportamientos verificables. Este documento conserva la intención y el recorrido, sin repetir sus reglas.

## Dos tiempos, una experiencia

La aplicación reúne dos formas de mirar el tiempo:

- **Aeropuertos ahora.** Para cualquiera de los aeropuertos del catálogo muestra el METAR y TAF más recientes que estén disponibles, cada uno con su hora y naturaleza de observación o pronóstico. La síntesis en lenguaje común, el desglose aeronáutico y el mensaje original son tres niveles de lectura accesibles en la misma ficha.
- **Episodios fechados.** Dos jornadas reales de ERA5 preparadas de antemano permiten estudiar Europa en mapas sinópticos y recorrer rutas entre aeropuertos. Ambos episodios cubren el mismo catálogo. La fecha permanece visible y los METAR/TAF actuales nunca se muestran como si describieran aquel momento.

El autor podrá introducir la aplicación en unas frases y dejar que el jurado elija aeropuertos, cambie de episodio, explore un mapa o reproduzca una ruta. Los ejemplos sugeridos facilitan la primera prueba; los controles permiten salir de ellos sin abrir una configuración extensa.

## Del mapa europeo al vuelo

La **vista sinóptica europea** tiene entidad propia. Permite explicar la situación general con mapas de superficie y de varios niveles de presión, como 850, 500 o 350 hPa. Ofrece productos compuestos para una lectura rápida y controles adicionales para seleccionar variables, niveles y capas compatibles. El mapa presenta horas, escalas y unidades, y deja observar valores concretos. Se inspira en la riqueza de los mapas meteorológicos utilizados en la asignatura, con una jerarquía más clara para la demostración.

La **vista de ruta** une cualquier par distinto del catálogo mediante una geodésica. Muestra distancia, duración y hora estimadas, un mapa del corredor, el perfil vertical y los fenómenos encontrados. Un avión avanza tanto en el mapa como en el perfil al reproducir o recorrer manualmente el vuelo. Cuando se alcanza otro campo horario, mapa, perfil y riesgos cambian juntos; no se mezclan dos horas en una misma imagen. El crucero tiene un valor inicial y puede ajustarse en un nivel avanzado.

La geodésica es una simplificación deliberada del vuelo. SkyBrief no pretende reconstruir la aerovía, un procedimiento ni una ruta que se haya volado realmente. El piloto anterior sobre N975 queda como antecedente de los métodos, no como traza ni resultado definitivo del producto.

## Interpretar sin ocultar el dato

En la ficha aeroportuaria, la interpretación accesible de METAR y TAF convive con la lectura técnica de viento, visibilidad, nubes, temperatura, presión y evolución prevista. El código original sigue a un gesto de distancia. La orientación de las pistas procede del catálogo aeroportuario, no del METAR. Con el viento disponible se ofrece una **selección meteorológica de cabecera**; si los datos no permiten distinguirla, se muestran alternativas o se indica que no hay selección.

En el episodio fechado, turbulencia en aire claro, cizalladura vertical y potencial de engelamiento se calculan con [indicadores documentados](diagnosticos-candidatos.md). La pantalla sitúa los tramos y fases afectados y utiliza una escala comprensible. Una ausencia de datos nunca se traduce en «sin riesgo». El viento fuerte y la corriente en chorro pueden verse en el mapa sin convertirse automáticamente en turbulencia. Fórmulas, umbrales, procedencia y límites quedan en el detalle técnico y en la documentación interna, sin llenar de explicaciones defensivas cada resultado.

La demostración usa datos históricos locales ya procesados; consultar las fichas actuales puede necesitar conexión. Si la consulta falla, la ficha distingue una lectura guardada de una recién recibida. La fecha de cada episodio, la hora de cada campo y la de cada parte permanecen claras sin exigir que el visitante conozca las fuentes antes de empezar.

## Alcance

La primera presentación se concentra en Europa y en los dos episodios acordados. Procesar pronósticos tridimensionales recientes sería una evolución posterior; antes habría que adaptar variables, niveles, mallas y tiempos y comprobar su calidad. El [análisis de fuentes](fuentes-candidatas.md) y los [pilotos ERA5](../datos-piloto/era5/) aportan la evidencia que sostiene la versión del concurso.

La identidad compartida de AeroLab y la dirección visual viven en el [espacio del concurso](../../concurso-prototipos-eiiia-2026/docs/identidad.md). La organización de pantallas, los datos y la validación del producto viven en la [especificación de SkyBrief](spec.md).
