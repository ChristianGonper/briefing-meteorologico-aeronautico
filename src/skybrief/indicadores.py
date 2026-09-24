"""Ellrod1, cizalladura vertical y potencial de engelamiento, con los cortes del método."""

from __future__ import annotations

import math

from skybrief.constantes import (
    CIZALLADURA_ALTO,
    CIZALLADURA_BAJO,
    CIZALLADURA_MEDIO,
    ELLROD_ALTO,
    ELLROD_BAJO,
    ELLROD_MEDIO,
    ENGELAMIENTO_ALTO,
    ENGELAMIENTO_BAJO,
    ENGELAMIENTO_MEDIO,
)
from skybrief.esquemas import IndicadorMuestra


def categoria(valor: float, bajo: float, medio: float, alto: float) -> str:
    if valor >= alto:
        return "alto"
    if valor >= medio:
        return "medio"
    if valor >= bajo:
        return "bajo"
    return "sin_senal"


def potencial_engelamiento(temperatura_c: float, humedad_pct: float, liquido_gkg: float) -> float | None:
    """None cuando humedad y agua líquida son discordantes: no se asigna nivel."""
    if -25 < temperatura_c < 0 and liquido_gkg >= 0.005 and humedad_pct < 50:
        return None
    if temperatura_c <= -25 or temperatura_c >= 0:
        membresia_t = 0.0
    elif temperatura_c < -15:
        membresia_t = (temperatura_c + 25) / 10
    elif temperatura_c <= -5:
        membresia_t = 1.0
    else:
        membresia_t = -temperatura_c / 5
    humedad = min(1.0, max(0.0, (humedad_pct - 70) / 25))
    liquido = min(1.0, max(0.0, liquido_gkg / 0.05))
    soporte = min(1.0, max(0.0, (humedad_pct - 50) / 30))
    return membresia_t * (0.2 * humedad + 0.8 * liquido) * soporte


def _sin_dato(motivo: str) -> IndicadorMuestra:
    return IndicadorMuestra(estado="sin_dato", motivo=motivo)


def _no_aplica(motivo: str) -> IndicadorMuestra:
    return IndicadorMuestra(estado="no_aplica", motivo=motivo)


def evaluar(muestra: dict[str, float | None] | None, fase: str) -> dict[str, IndicadorMuestra]:
    if muestra is None:
        motivo = "No hay dos niveles válidos que encierren la posición, o el punto queda fuera de la malla."
        return {"ellrod1": _sin_dato(motivo), "cizalladura": _sin_dato(motivo), "engelamiento": _sin_dato(motivo)}

    def valido(*nombres: str) -> bool:
        return all(muestra.get(nombre) is not None and math.isfinite(float(muestra[nombre])) for nombre in nombres)

    if not valido("presion_hpa"):
        ellrod_m = _sin_dato("Falta la presión evaluada.")
    elif muestra["presion_hpa"] <= 500 and not valido("deformacion_s1", "cizalladura_s1"):
        ellrod_m = _sin_dato("Falta deformación o cizalladura válida en esta capa.")
    elif muestra["presion_hpa"] <= 500:
        ellrod = muestra["cizalladura_s1"] * muestra["deformacion_s1"]
        ellrod_m = IndicadorMuestra(
            estado=categoria(ellrod, ELLROD_BAJO, ELLROD_MEDIO, ELLROD_ALTO),
            valor=ellrod, unidad="s⁻²",
            variables={"deformacion_s1": muestra["deformacion_s1"], "cizalladura_s1": muestra["cizalladura_s1"]},
        )
    else:
        ellrod_m = _no_aplica("La presión de la muestra es mayor de 500 hPa.")

    if not valido("altura_m"):
        cizalla_m = _sin_dato("Falta la altura del campo.")
    elif fase in ("ascenso", "descenso") and muestra["altura_m"] <= 5000 and not valido("cizalladura_s1"):
        cizalla_m = _sin_dato("Falta cizalladura válida en esta capa.")
    elif fase in ("ascenso", "descenso") and muestra["altura_m"] <= 5000:
        cizalla = muestra["cizalladura_s1"] * 1000
        cizalla_m = IndicadorMuestra(
            estado=categoria(cizalla, CIZALLADURA_BAJO, CIZALLADURA_MEDIO, CIZALLADURA_ALTO),
            valor=cizalla, unidad="m/s/km",
            variables={"cizalladura_s1": muestra["cizalladura_s1"], "altura_m": muestra["altura_m"]},
        )
    else:
        cizalla_m = _no_aplica("Sólo se evalúa en ascenso o descenso por debajo de 5000 m.")

    if not valido("temperatura_c", "humedad_pct", "liquido_gkg"):
        hielo = _sin_dato("Falta temperatura, humedad o agua líquida modelada en esta capa.")
        return {"ellrod1": ellrod_m, "cizalladura": cizalla_m, "engelamiento": hielo}
    indice = potencial_engelamiento(muestra["temperatura_c"], muestra["humedad_pct"], muestra["liquido_gkg"])
    variables = {
        "temperatura_c": muestra["temperatura_c"],
        "humedad_pct": muestra["humedad_pct"],
        "liquido_gkg": muestra["liquido_gkg"],
    }
    if indice is None:
        hielo = IndicadorMuestra(
            estado="no_evaluable",
            variables=variables,
            motivo="Humedad inferior al 50 % con agua líquida modelada entre −25 y 0 °C.",
        )
    else:
        hielo = IndicadorMuestra(
            estado=categoria(indice, ENGELAMIENTO_BAJO, ENGELAMIENTO_MEDIO, ENGELAMIENTO_ALTO),
            valor=indice, unidad="1", variables=variables,
        )
    return {"ellrod1": ellrod_m, "cizalladura": cizalla_m, "engelamiento": hielo}
