---
name: git-atomic-commits
description: >
  Organiza y ejecuta commits pequeños, atómicos y ordenados sólo cuando el usuario
  pide explícitamente guardar cambios en Git o realizar commits.
---

# Commits atómicos

Esta skill se aplica únicamente ante una petición explícita de hacer commits.

## Principios

1. **Unidad lógica real.** Cada commit representa la unidad mínima completa que deja el repositorio coherente. La define la responsabilidad del cambio, no la cantidad o tipo de archivos.
2. **Gobernanza integrada cuando corresponde.** Código, pruebas, recursos y actualización documental pertenecen al mismo commit cuando responden a una sola responsabilidad. Una fase documental no constituye por sí misma un commit obligatorio.
3. **Responsabilidades separadas.** Los cambios independientes se dividen en commits distintos, aunque se hayan realizado durante una misma sesión.
4. **Mensajes en español.** Usar tercera persona del presente (`Añade`, `Refina`, `Corrige`), menos de 72 caracteres, sin punto final, emojis ni prefijos como `feat:` o `fix:`.
5. **Staging exacto.** Añadir rutas explícitas; no usar selecciones amplias que incorporen trabajo ajeno o no revisado.

## Procedimiento

1. Ejecutar `git status -u` y revisar todo el árbol sin modificarlo.
2. Inspeccionar los diffs y distinguir las unidades lógicas por propósito.
3. Proponer la agrupación si el alcance no es inequívoco.
4. Preparar cada unidad con `git add <ruta1> <ruta2> ...` usando rutas exactas.
5. Comprobar el área de staging con `git status` y, cuando proceda, `git diff --cached`.
6. Crear el commit con un mensaje conforme a estas reglas.
7. Repetir únicamente para las demás unidades autorizadas.
8. Verificar el resultado con `git status` y `git log -n 5 --oneline`.

Nunca se asume que `spec.md`, `plan.md` o las tareas deban tener cada uno su propio commit. Se agrupan o separan según la responsabilidad concreta y la petición del usuario.
