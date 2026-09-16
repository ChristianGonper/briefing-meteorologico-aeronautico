# AGENTS.md

## Propósito

Este repositorio desarrolla una aplicación de briefing meteorológico aeronáutico para el concurso de prototipos. La prioridad es convertir información meteorológica rigurosa en una experiencia clara, guiada y con profundidad técnica opcional.

## Antes de trabajar

1. Consultar [ESTADO.md](ESTADO.md) para conocer el foco y la fase actuales.
2. Leer sólo los documentos que correspondan a la tarea:

| Si la tarea afecta a… | Consultar… |
|---|---|
| Principios innegociables del producto | [docs/constitucion.md](docs/constitucion.md) |
| Alcance o comportamiento global | [docs/vision.md](docs/vision.md) |
| Relato y demostración | [docs/storytelling.md](docs/storytelling.md) |
| Identidad visual común | [docs/identidad.md](../concurso-prototipos-eiiia-2026/docs/identidad.md) |
| Metodología compartida | [docs/metodologia-sdd.md](../concurso-prototipos-eiiia-2026/docs/metodologia-sdd.md) |
| Función en desarrollo | Sólo la spec activa indicada en [ESTADO.md](ESTADO.md) |

No leer de forma masiva el repositorio meteorológico anterior ni documentación histórica. Sólo se consulta cuando una tarea lo solicita y como referencia, nunca como fuente automática de verdad.

## Autoridad y actualización

| Si cambia... | Modificar primero... | Actualizar además... |
|---|---|---|
| Un límite o principio innegociable del producto | [docs/constitucion.md](docs/constitucion.md) | La visión o spec afectada sólo si necesita concretarlo |
| El alcance o comportamiento global | [docs/vision.md](docs/vision.md) | La spec afectada cuando exista |
| El relato o recorrido de demostración | [docs/storytelling.md](docs/storytelling.md) | La spec de interfaz afectada cuando exista |
| Una capacidad concreta | Su `spec.md` | Su `plan.md` y `tasks.md` sólo en las fases autorizadas |
| El foco, fase, spec activa o bloqueo local | [ESTADO.md](ESTADO.md) | [TAREAS.md](TAREAS.md) sólo si cambia trabajo abierto |
| Una intención futura todavía sin spec | [TAREAS.md](TAREAS.md) | Nada más hasta que se decida especificarla |
| Metodología o identidad compartida | El documento canónico enlazado del repositorio común | La documentación local sólo si cambia una concreción del producto |

No actualices el estado ni las tareas del repositorio común por un cambio exclusivamente meteorológico.

## Reglas de trabajo

- La especificación define intención y comportamiento; el plan define la implementación; las tareas dividen la ejecución. Son autorizaciones separadas.
- Al terminar una spec, detenerse. No crear el plan, las tareas ni código sin una petición explícita.
- Al terminar un plan, detenerse. No generar tareas ni ejecutar la implementación automáticamente.
- No introducir en código comportamiento relevante que no esté respaldado antes por la spec gobernante.
- Un cambio conceptual sobre una función existente actualiza primero su spec. Los ajustes inequívocamente cosméticos o mecánicos pueden realizarse directamente.
- No copiar ni heredar fórmulas, umbrales, índices de riesgo o diagnósticos del proyecto anterior. Toda formulación científica debe estar respaldada por bibliografía real, con variables, unidades, supuestos y límites documentados canónicamente.
- Mantener una única fuente de verdad por concepto. Evitar duplicaciones y documentación ornamental.
- Al cerrar y validar una spec, condensar plan y tareas para conservar decisiones, resultado, verificaciones, fecha y deuda real; el historial detallado permanece en Git.
- Las referencias a archivos, rutas o documentos deben escribirse siempre como enlaces markdown funcionales (`[docs/vision.md](docs/vision.md)`), no como texto plano entre comillas ni comillas invertidas.
- Si entre dos turnos de trabajo aparecen modificaciones manuales realizadas por el usuario en el repositorio, nunca deben revertirse de forma automática. Si alguna modificación es crítica, altera sustancialmente la funcionalidad o entra en contradicción directa con los criterios gobernantes del proyecto, se debe consultar primero al usuario antes de actuar sobre ella.
