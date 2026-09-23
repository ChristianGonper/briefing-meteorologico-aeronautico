"""Selección meteorológica de pista. La misma regla vale para METAR y para ERA5."""

from __future__ import annotations

import math
from datetime import datetime

from skybrief.constantes import CALMA_KT, EMPATE_PISTA_KT, KT_POR_MS
from skybrief.esquemas import Cabecera, ComponenteCabecera, SeleccionPista


def direccion_desde_componentes(este_ms: float, norte_ms: float) -> tuple[float, float]:
    """Dirección de procedencia en grados y velocidad en nudos."""
    velocidad_ms = math.hypot(este_ms, norte_ms)
    direccion = (270 - math.degrees(math.atan2(norte_ms, este_ms))) % 360
    return direccion, velocidad_ms * KT_POR_MS


def _lado(cruzado_kt: float) -> str:
    if abs(cruzado_kt) < 0.05:
        return "ninguno"
    return "derecha" if cruzado_kt > 0 else "izquierda"


def _componente(cabecera: Cabecera, direccion: float, velocidad_kt: float, racha_kt: float | None) -> ComponenteCabecera:
    delta = math.radians((direccion - cabecera.orientacion_verdadera_grados + 540) % 360 - 180)
    cara = velocidad_kt * math.cos(delta)
    cruzado = velocidad_kt * math.sin(delta)
    racha_cara = racha_cruzado = None
    if racha_kt is not None:
        racha_cara = racha_kt * math.cos(delta)
        racha_cruzado = racha_kt * math.sin(delta)
    return ComponenteCabecera(
        identificador=cabecera.identificador,
        orientacion_verdadera_grados=cabecera.orientacion_verdadera_grados,
        viento_de_cara_kt=round(cara, 1),
        viento_cruzado_kt=round(cruzado, 1),
        lado_cruzado=_lado(cruzado),
        racha_de_cara_kt=None if racha_cara is None else round(racha_cara, 1),
        racha_cruzado_kt=None if racha_cruzado is None else round(racha_cruzado, 1),
    )


def seleccionar_pista(
    cabeceras: list[Cabecera],
    *,
    direccion_grados: float | None,
    velocidad_kt: float | None,
    racha_kt: float | None,
    variable: bool,
    fuente: str,
    hora: datetime | None,
) -> SeleccionPista:
    if not cabeceras:
        return SeleccionPista(
            estado="sin_dato", titulo="Sin selección",
            motivo="No hay cabeceras abiertas con orientación verdadera válida.",
            fuente=fuente, hora=hora, direccion_texto="sin dato",
        )
    if velocidad_kt is None or (direccion_grados is None and not variable):
        return SeleccionPista(
            estado="sin_dato", titulo="Sin selección",
            motivo="Falta dirección o velocidad del viento sostenido.",
            fuente=fuente, hora=hora, direccion_texto="sin dato",
            velocidad_kt=velocidad_kt, racha_kt=racha_kt,
        )

    componentes = []
    if direccion_grados is not None:
        componentes = [_componente(cabecera, direccion_grados, velocidad_kt, racha_kt) for cabecera in cabeceras]
    direccion_texto = "VRB" if variable else f"{direccion_grados:.0f}°"

    if velocidad_kt <= CALMA_KT:
        return SeleccionPista(
            estado="calma", titulo="Viento en calma",
            motivo="Con 2 kt o menos no se destaca una cabecera.",
            fuente=fuente, hora=hora, direccion_grados=direccion_grados,
            direccion_texto=direccion_texto, velocidad_kt=velocidad_kt, racha_kt=racha_kt,
            cabeceras=componentes,
        )
    if variable or direccion_grados is None:
        return SeleccionPista(
            estado="variable", titulo="Dirección variable",
            motivo="La dirección VRB no permite comparar componentes de cara.",
            fuente=fuente, hora=hora, direccion_texto="VRB",
            velocidad_kt=velocidad_kt, racha_kt=racha_kt, cabeceras=componentes,
        )

    mejor = max(item.viento_de_cara_kt for item in componentes)
    destacadas = [item.identificador for item in componentes if mejor - item.viento_de_cara_kt <= EMPATE_PISTA_KT]
    if len(destacadas) == 1:
        return SeleccionPista(
            estado="seleccionada", titulo=f"Cabecera {destacadas[0]}",
            motivo="Mayor componente de viento de cara. Una diferencia de hasta 2 kt se trataría como empate.",
            fuente=fuente, hora=hora, direccion_grados=direccion_grados,
            direccion_texto=direccion_texto, velocidad_kt=velocidad_kt, racha_kt=racha_kt,
            cabeceras=componentes, destacadas=destacadas,
        )
    return SeleccionPista(
        estado="empate", titulo="Empate entre cabeceras",
        motivo="La componente de cara difiere en 2 kt o menos. Se muestran las alternativas, sin elegir una.",
        fuente=fuente, hora=hora, direccion_grados=direccion_grados,
        direccion_texto=direccion_texto, velocidad_kt=velocidad_kt, racha_kt=racha_kt,
        cabeceras=componentes, destacadas=destacadas,
    )
