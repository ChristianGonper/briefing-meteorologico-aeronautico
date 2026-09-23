# Método y lectura interna de los indicadores del piloto

**Estado:** método reproducible adoptado para los pilotos Barcelona–Madrid de marzo de 2024 y noviembre de 2023. Las categorías siguientes pertenecen a SkyBrief y describen la **intensidad de un indicador en ERA5**; no equivalen a intensidad experimentada, probabilidad, PIREP ni EDR medido. El cálculo está en [analizar-perfil.py](analizar-perfil.py) y cada muestra de marzo en [muestreo-perfil.csv](muestreo-perfil.csv). El detalle técnico queda aquí; la aplicación mostrará primero los fenómenos y resultados relevantes.

## Vuelo y datos asignados

- Salida: **12:20 UTC** de LEBL. Distancia de la [traza](ruta-lebl-lemd.geojson): **508,5 km**, mayoritariamente sobre la N975 y con dos enlaces estimados a aeropuertos. Velocidad media respecto al suelo fija de **500 km/h**. Llegada calculada: **13:21:01 UTC**.
- Altura nominal de crucero: **30 000 ft ≈ 9144 m**. Ascenso y descenso lineales a **2000 ft/min**, de aproximadamente 4 m a 9144 m en **15,0 min** y de 9144 m a aproximadamente 610 m en **14,0 min**. El resto es crucero. Son alturas geométricas aproximadas para el piloto; antes del producto habrá que cerrar la correspondencia rigurosa con nivel de vuelo y presión.
- La posición se muestrea cada **5 km como máximo** a lo largo de la aerovía y los enlaces estimados. Cada muestra toma por interpolación bilineal los cuatro nodos vecinos de la malla de 0,25°. No se interpolan horas: hasta las **12:59:59** se usa el campo de las 12:00 y desde las **13:00** el de las 13:00. El cambio se produce durante el crucero.
- El archivo utilizado contiene los niveles **1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750, 700, 650, 600, 550, 500, 450, 400, 350, 300, 250, 225 y 200 hPa**. Se conservaron los doce niveles originales para comparar extracciones, pero el cálculo usa estos 23.
- Para cada punto se excluyen niveles de presión iguales o superiores a la **menor presión superficial** de los cuatro nodos vecinos; así no se usan valores interpolados por ERA5 bajo el terreno. La altura de cada nivel se obtiene con `H = z / 9,80665`, donde `z` es geopotencial. Las variables se interpolan linealmente entre las dos alturas que encierran el vuelo; la presión se interpola en su logaritmo. Si el perfil queda por debajo del primer nivel válido, la muestra figura **sin datos**.

## Turbulencia en aire claro: Ellrod1

Se aplica a las muestras cuya presión estimada es **≤ 500 hPa**. La [definición original de Ellrod y Knapp](https://journals.ametsoc.org/view/journals/wefo/7/1/1520-0434_1992_007_0150_aocatf_2_0_co_2.xml) y el [memo técnico de ECMWF](https://www.ecmwf.int/sites/default/files/elibrary/2021/19870-experimenting-clean-air-turbulence-cat-index-ifs.pdf) respaldan el producto de deformación horizontal por cizalladura vertical. Aquí:

`D = √[(∂u/∂x − ∂v/∂y)² + (∂v/∂x + ∂u/∂y)²]` en `s⁻¹`.

`S = √[(u₂−u₁)² + (v₂−v₁)²] / |H₂−H₁|` en `s⁻¹`.

`Ellrod1 = D × S` en `s⁻²`.

Los gradientes horizontales usan distancias físicas sobre la esfera (`x = R cosφ·λ`, `y = R·φ`) y diferencias centradas en los nodos interiores. `S` se calcula entre los dos niveles válidos que rodean la altura del vuelo. Se interpola `D` entre esos mismos niveles. **El valor calculado no se transforma a EDR**, porque eso exigiría calibrarlo frente a observaciones y a esta resolución.

| Categoría interna | Ellrod1 (`s⁻²`) |
|---|---:|
| Sin señal | `< 1×10⁻⁷` |
| Bajo | `≥ 1×10⁻⁷` y `< 3×10⁻⁷` |
| Medio | `≥ 3×10⁻⁷` y `< 5×10⁻⁷` |
| Alto | `≥ 5×10⁻⁷` |

Son cortes de lectura **propios y fijos para estos casos**, elegidos en el orden de magnitud de [Ellrod1 publicado para otro sistema de pronóstico](https://rmets.onlinelibrary.wiley.com/doi/10.1002/met.1373), no umbrales calibrados para ERA5. En ese estudio figuran cortes desde `3×10⁻⁷ s⁻²`; aquí se añade un escalón inferior de lectura. Los 500 hPa acotan la lectura a atmósfera media/alta y evitan interpretar como CAT la señal de capas próximas a superficie.

## Cizalladura vertical en ascenso y descenso

Se reutiliza `S`, mostrado como `1000 × S` en **m/s por km vertical**, sólo en las fases de ascenso y descenso y a alturas **≤ 5000 m**. Esta elección señala capas en las que cambia el vector viento; **no** diagnostica microburst ni cizalladura puntual en una pista. No se usa velocidad vertical atmosférica: «ascenso» y «descenso» son fases del avión.

| Categoría interna | Cambio de viento por km vertical |
|---|---:|
| Sin señal | `< 2 m/s/km` |
| Bajo | `≥ 2` y `< 4 m/s/km` |
| Medio | `≥ 4` y `< 6 m/s/km` |
| Alto | `≥ 6 m/s/km` |

Los cortes son propios y redondos para interpretar el cambio vectorial: `2`, `4` y `6 m/s/km` equivalen aproximadamente a `1,2`, `2,4` y `3,6 kt` por `1000 ft`. Se revisarán frente a más episodios, sin ajustar los cortes a cada ruta. La [escala espacial de la cizalladura tratada por OACI](https://www.icao.int/safety/meteorology/METWSG/Meeting%20MetaData/METWSG.4.SN.009.6.en.pdf) es más fina que esta malla; la categoría sólo describe el gradiente resuelto.

## Potencial de engelamiento

El indicador propio combina temperatura `T` en °C, humedad relativa `RH` en % y agua líquida nubosa específica `L` en **g/kg** (`1000 × clwc` de ERA5). La presencia de agua líquida a temperatura subcero es el mecanismo físico central descrito en [mediciones en vuelo](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2019GL084424); los métodos de tipo [SFIP estudiados con modelos](https://rmets.onlinelibrary.wiley.com/doi/abs/10.1002/met.1505) motivan una combinación gradual, aunque **estos pesos y cortes son de SkyBrief**.

`mT = 0` fuera de `−25 < T < 0`; sube linealmente de `0` a `1` entre `−25` y `−15 °C`, vale `1` entre `−15` y `−5 °C`, y baja linealmente hasta `0` en `0 °C`.

`mRH = limitar((RH − 70) / 25, 0, 1)`; `mL = limitar(L / 0,05, 0, 1)`; `mS = limitar((RH − 50) / 30, 0, 1)`.

`I = mT × (0,2·mRH + 0,8·mL) × mS`, entre `0` y `1`.

| Categoría interna | Índice `I` |
|---|---:|
| Sin señal | `< 0,20` |
| Bajo | `≥ 0,20` y `< 0,45` |
| Medio | `≥ 0,45` y `< 0,70` |
| Alto | `≥ 0,70` |

La ponderación da más peso al líquido modelado y permite una señal baja si la humedad es alta aunque `clwc` sea cero. `mS` exige coherencia mínima entre humedad y líquido. Si `−25 < T < 0 °C`, `L ≥ 0,005 g/kg` y `RH < 50 %`, los datos se marcan **discordantes** y no se asigna nivel: esta regla se añadió al contrastar el episodio de noviembre, donde el promedio de malla podía combinar líquido con aire aparentemente seco. El máximo de membresía en `0,05 g/kg` y las categorías son **umbrales de esta demostración**, no tasas de acumulación de hielo ni severidades aeronáuticas. El agua líquida del modelo no identifica tamaño de gota ni garantiza lo que encontrará un avión.

## Resultado y siguiente contraste

De **110** muestras de marzo, **107** tienen niveles válidos. El máximo de Ellrod1 en su ámbito es **4,03×10⁻⁷ s⁻²**, categoría interna **media**, en la N975 durante el ascenso cerca de 500 hPa a las 12:29; el máximo de crucero es **2,64×10⁻⁷ s⁻²**, **bajo**, tras el cambio de campo. La cizalladura alcanza **6,96 m/s/km** en N975 durante el ascenso y **10,39 m/s/km** en el enlace estimado hacia LEMD, ambos **altos** en esta escala. El índice de engelamiento llega a **0,93** y **0,90** en dos muestras de ese enlace a las 13:17–13:18, con temperatura aproximada de −5,4 a −4,5 °C y líquido de 0,082 a 0,114 g/kg. La procedencia de la conexión está indicada en la [traza](README.md#traza-barcelonamadrid).

La [prueba de sensibilidad](sensibilidad.md) varía hora, altura, velocidad y resolución vertical; el [caso de noviembre](../barcelona-madrid-2023-11-02/README.md) contrasta otra situación sinóptica sin reajustar umbrales. Así se sostienen estas categorías aproximadas para el concurso. Una [capa de viento a 300/250/200 hPa](../europa-chorro-2023-11-02/README.md) muestra la corriente en chorro por separado del índice CAT.
