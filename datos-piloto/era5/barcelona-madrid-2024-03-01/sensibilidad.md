# Contraste de los indicadores y del perfil

Se repitió [el mismo cálculo](analizar-perfil.py) sobre la [misma ruta de 508,5 km](ruta-lebl-lemd.geojson), sin modificar ecuaciones ni umbrales entre ejecuciones. Cada recuento corresponde a **posiciones muestreadas cada ≤5 km**, no a observaciones independientes ni a una probabilidad. Las categorías están definidas en el [método interno](metodo-indicadores.md).

| Variante del 1 de marzo de 2024 | CAT sin señal / bajo / medio / alto | Cizalladura alta | Engelamiento alto | Lectura |
|---|---:|---:|---:|---|
| Base: 12:20, 500 km/h, 30 000 ft, 23 niveles | 13 / 59 / 5 / 0 | 4 | 2 | 107 de 110 muestras con datos; cambio de campo durante el crucero. |
| Crucero a 28 000 ft | 53 / 19 / 5 / 0 | 4 | 2 | Cambia claramente la lectura CAT durante el crucero. |
| Crucero a 32 000 ft | 11 / 61 / 5 / 0 | 4 | 2 | El nivel superior mantiene más tramos CAT bajos. |
| Salida a las 12:10 | 13 / 59 / 5 / 0 | 4 | 2 | Cambia el lugar de transición entre campos, sin cambiar los máximos de este caso. |
| Salida a las 12:30 | 16 / 56 / 5 / 0 | 4 | 2 | Tres muestras de CAT pasan de bajo a sin señal. |
| Velocidad media 450 km/h | 15 / 60 / 5 / 0 | 2 | 1 | Cambia qué parte del recorrido coincide con cada fase vertical. |
| Velocidad media 550 km/h | 12 / 57 / 5 / 0 | 3 | 1 | Aparece además una muestra de líquido/humedad discordantes. |
| **Sólo 12 niveles**, demás supuestos base | 16 / 61 / 0 / 0 | 1 | 0 | La separación vertical borra señales; justifica el archivo ampliado a 23 niveles. |

La escala CAT **sí responde a la altitud elegida**, como debe hacerlo un diagnóstico vertical. En cambio, cambiar la hora de salida diez minutos dentro de este par de campos produce una variación pequeña. La diferencia de 12 a 23 niveles es material: no conviene decidir estos indicadores con el primer archivo reducido.

## Segundo episodio, mismos criterios

El [2 de noviembre de 2023](../barcelona-madrid-2023-11-02/README.md), con la configuración base y 23 niveles, da **0 / 3 / 23 / 51** para CAT, **18** posiciones de cizalladura alta y **una** de engelamiento medio. Otras **diez** muestras de engelamiento quedan como «datos discordantes» por humedad baja junto a líquido modelado. La [capa europea de viento](../europa-chorro-2023-11-02/README.md) muestra un chorro intenso en esa fecha. El contraste entre episodios muestra que la escala fija distingue situaciones muy diferentes sin forzar un máximo alto en el caso de marzo.

**Decisión para este alcance:** mantener los 23 niveles, las dos horas con salto explícito, la máscara de presión superficial y las escalas propias documentadas. El episodio de noviembre sirve para explicar viento en altura, CAT y cizalladura con señales marcadas; el de marzo aporta un contraste más tranquilo y señal de engelamiento durante la conexión estimada de llegada. La elección final de pantallas y episodios pertenece al siguiente paso de definición de producto.
